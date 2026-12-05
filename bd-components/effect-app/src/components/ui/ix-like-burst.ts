import { Effect, Queue, Schema, Stream } from "effect"
import { Command, Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, Presence, presence, reducedMotion } from "@/lib/motion"
import { Timer } from "./_motion-small-b.ts"

const EASE = [0.23, 1, 0.32, 1] as const
const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const INSTANT = { duration: 0 } as const

const HEART = "M12 20.3 4.3 12.6a4.8 4.8 0 0 1 6.8-6.8l.9.9.9-.9a4.8 4.8 0 0 1 6.8 6.8Z"

const SPARKS = Array.from({ length: 8 }, (_, i) => {
  const h = (((i + 1) * 2654435761) % 997) / 997
  const angle = (i / 8) * Math.PI * 2 - Math.PI / 2 + (h - 0.5) * 0.4
  const distance = 13 + h * 9
  return {
    x: Math.round(Math.cos(angle) * distance * 10) / 10,
    y: Math.round(Math.sin(angle) * distance * 10) / 10,
    size: h > 0.5 ? 4 : 3,
    delay: Math.round(h * 50) / 1000
  }
})

const DEFAULT_FORMAT = (value: number) => new Intl.NumberFormat("en-US").format(value)

/**
 * Persists a like. Receives the intended state and an AbortSignal that fires
 * when a newer toggle supersedes this one. Its resolved value is ignored.
 */
export type LikeCommit<TCommitResult = void> = (liked: boolean, signal: AbortSignal) => Promise<TCommitResult>

// -----------------------------------------------------------------------------
// Callbacks: a component's props are Schema data, so the functions the
// original takes (`onCommit`, `onError`, `format`) wait here under the
// instance's key, set each time the parent renders.
// -----------------------------------------------------------------------------

interface Callbacks {
  readonly onCommit: LikeCommit<unknown> | undefined
  readonly onError: ((cause: unknown) => void) | undefined
  readonly format: (value: number) => string
}

const callbacks = new Map<string, Callbacks>()

// -----------------------------------------------------------------------------
// State: the original's `useOptimisticLike`
// -----------------------------------------------------------------------------

const LikeMessage = UiSchema.TaggedEnum({
  ClickedLike: {},
  /** The handle's `toggle()` (see `LikeBurstToggle`): the same change, without `onToggle`. */
  ToggledByHandle: {},
  SettledToggles: { token: Schema.String },
  CommittedLike: { seq: Schema.Number },
  FailedCommit: { seq: Schema.Number },
  FinishedCountExit: { id: Schema.Number }
})

export const LikeBurstEvents = UiSchema.TaggedEnum({
  Toggled: { liked: Schema.Boolean }
})

const Entry = Schema.Struct({
  id: Schema.Number,
  count: Schema.Number,
  present: Schema.Boolean,
  first: Schema.Boolean
})

type EntryType = typeof Entry.Type

/** AnimatePresence keyed by the shown count: the old number leaves as the new one enters. */
const withCount = (entries: ReadonlyArray<EntryType>, nextId: number, count: number) => {
  const current = entries.find((entry) => entry.present)
  if (current !== undefined && current.count === count) return { entries, nextId }
  return {
    entries: [
      ...entries.map((entry) => (entry.present ? { ...entry, present: false } : entry)),
      { id: nextId, count, present: true, first: false }
    ],
    nextId: nextId + 1
  }
}

/** The `toggle` of each instance, by the key its root registers. */
const handles = new Map<string, () => void>()

/**
 * The imperative handle's `toggle()` (`useImperativeHandle(ref, () => ({ toggle }))`):
 * a Command that flips the like of the instance with that key, optimistically,
 * as a press does, but without calling `onToggle` (the handle never did).
 *
 * ```ts
 * ClickedToggle: ($) => $.run(LikeBurstToggle.make({ key: "saved" }))
 * ```
 */
export const LikeBurstToggle = Command.make(
  "IxLikeBurstToggle",
  { args: { key: Schema.String } },
  ({ key }: { key: string }) =>
    Effect.sync(() => {
      handles.get(key)?.()
      return Component.noop
    })
)

const LikeHandle = Mount.makeStream(
  "IxLikeBurstHandle",
  { args: { key: Schema.String } },
  (_node: unknown, args) =>
    Stream.callback<typeof LikeMessage.Type>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          handles.set(args.key, () => Queue.offerUnsafe(queue, LikeMessage.ToggledByHandle()))
        }),
        () => Effect.sync(() => void handles.delete(args.key))
      )
    )
)

/** Runs the caller's commit and reports how it ended. */
const CommitRunner = Mount.makeStream(
  "LikeCommit",
  { args: { key: Schema.String, seq: Schema.Number, liked: Schema.Boolean } },
  (_node: unknown, args, changes) =>
    Stream.callback<typeof LikeMessage.Type>((queue) =>
      Effect.gen(function*() {
        let controller: AbortController | undefined
        let current = { seq: -2, liked: false }
        const stop = () => {
          controller?.abort()
          controller = undefined
        }
        const start = (next: typeof args) => {
          if (next.seq === current.seq && next.liked === current.liked) return
          current = { seq: next.seq, liked: next.liked }
          stop()
          if (next.seq < 0) return
          const run = callbacks.get(next.key)?.onCommit
          if (run === undefined) return
          const own = new AbortController()
          controller = own
          run(next.liked, own.signal).then(
            () => {
              if (!own.signal.aborted) Queue.offerUnsafe(queue, LikeMessage.CommittedLike({ seq: next.seq }))
            },
            (cause: unknown) => {
              if (own.signal.aborted) return
              callbacks.get(next.key)?.onError?.(cause)
              Queue.offerUnsafe(queue, LikeMessage.FailedCommit({ seq: next.seq }))
            }
          )
        }
        start(args)
        yield* Effect.addFinalizer(() => Effect.sync(stop))
        yield* Stream.runForEach(changes, (next) => Effect.sync(() => start(next))).pipe(Effect.forkScoped)
      })
    )
)

/** `toggle` of `useOptimisticLike`: flips the intent, the count and the burst, and restarts the settle timer. */
const toggled = ($: any) => {
  const next = !$.model.liked
  const count = $.model.count + (next ? 1 : -1)
  const shown = withCount($.model.entries, $.model.nextEntry, count)
  return $.evolve({
    liked: next,
    count,
    pending: true,
    burst: next ? $.model.burst + 1 : $.model.burst,
    timerSeq: $.model.timerSeq + 1,
    timerOn: true,
    entries: shown.entries,
    nextEntry: shown.nextId
  })
}

const LikeBurstState = Html.component({
  name: "LikeBurst",
  props: Schema.Struct({
    /** The instance's key, which also keys its callbacks. */
    callbackKey: Schema.String,
    initialLiked: Schema.optional(Schema.Boolean),
    initialCount: Schema.optional(Schema.Number),
    settle: Schema.optional(Schema.Number),
    label: Schema.optional(Schema.String),
    activeLabel: Schema.optional(Schema.String),
    disabled: Schema.optional(Schema.Boolean),
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    liked: Schema.Boolean,
    count: Schema.Number,
    pending: Schema.Boolean,
    burst: Schema.Number,
    settledLiked: Schema.Boolean,
    settledCount: Schema.Number,
    truthLiked: Schema.Boolean,
    truthCount: Schema.Number,
    seq: Schema.Number,
    timerSeq: Schema.Number,
    timerOn: Schema.Boolean,
    commit: Schema.NullOr(Schema.Struct({ seq: Schema.Number, liked: Schema.Boolean, count: Schema.Number })),
    entries: Schema.Array(Entry),
    nextEntry: Schema.Number
  }),
  message: LikeMessage,
  events: LikeBurstEvents
}).make({
  init: ($) => {
    const liked = $.props.initialLiked ?? false
    const count = $.props.initialCount ?? 0
    return {
      liked,
      count,
      pending: false,
      burst: 0,
      settledLiked: liked,
      settledCount: count,
      truthLiked: liked,
      truthCount: count,
      seq: 0,
      timerSeq: 0,
      timerOn: false,
      commit: null,
      entries: [{ id: 0, count, present: true, first: true }],
      nextEntry: 1
    }
  },
  update: {
    ClickedLike: ($) => {
      const next = !$.model.liked
      return toggled($).emit(LikeBurstEvents.Toggled({ liked: next }))
    },
    ToggledByHandle: ($) => toggled($),
    // `flush`: the settle timer ran out.
    SettledToggles: ($, { token }) => {
      if (token !== String($.model.timerSeq)) return $.model
      const m = $.model
      const seq = m.seq + 1
      const intent = m.liked
      if (intent === m.truthLiked) {
        const shown = withCount(m.entries, m.nextEntry, m.truthCount)
        return $.evolve({
          timerOn: false,
          seq,
          commit: null,
          liked: m.truthLiked,
          count: m.truthCount,
          pending: false,
          entries: shown.entries,
          nextEntry: shown.nextId
        })
      }
      const target = { liked: intent, count: m.count }
      if (callbacks.get($.props.callbackKey)?.onCommit === undefined) {
        return $.evolve({
          timerOn: false,
          seq,
          commit: null,
          truthLiked: target.liked,
          truthCount: target.count,
          settledLiked: target.liked,
          settledCount: target.count,
          pending: false
        })
      }
      return $.evolve({ timerOn: false, seq, pending: true, commit: { seq, ...target } })
    },
    CommittedLike: ($, { seq }) => {
      const m = $.model
      if (seq !== m.seq || m.commit === null) return $.model
      return $.evolve({
        commit: null,
        truthLiked: m.commit.liked,
        truthCount: m.commit.count,
        settledLiked: m.commit.liked,
        settledCount: m.commit.count,
        pending: false
      })
    },
    FailedCommit: ($, { seq }) => {
      const m = $.model
      if (seq !== m.seq) return $.model
      const shown = withCount(m.entries, m.nextEntry, m.truthCount)
      return $.evolve({
        commit: null,
        liked: m.truthLiked,
        count: m.truthCount,
        pending: false,
        entries: shown.entries,
        nextEntry: shown.nextId
      })
    },
    FinishedCountExit: ($, { id }) => $.evolve({ entries: $.model.entries.filter((entry) => entry.id !== id || entry.present) })
  },
  view: (h, model) => {
    const props = h.props
    const reduced = reducedMotion()
    const format = callbacks.get(props.callbackKey)?.format ?? DEFAULT_FORMAT
    const label = props.label ?? "Like"
    const activeLabel = props.activeLabel ?? "Liked"
    const initialLiked = props.initialLiked ?? false

    const base = model.liked ? model.count - 1 : model.count
    const low = format(base)
    const high = format(base + 1)
    const widest = high.length >= low.length ? high : low

    const heartTransition = reduced ? INSTANT : CROSSFADE
    const fillTransition = reduced ? INSTANT : CELL

    // First paint is the state the instance started in; motion drives every change after it.
    const outlineFirst = { initial: false as const, animate: { opacity: initialLiked ? 0 : 1 } }
    const fillFirst = { initial: false as const, animate: { opacity: initialLiked ? 1 : 0, scale: initialLiked ? 1 : 0.55 } }
    const labelFirst = { initial: false as const, animate: { opacity: initialLiked ? 0 : 1 } }
    const activeFirst = { initial: false as const, animate: { opacity: initialLiked ? 1 : 0 } }

    const outline = { ...outlineFirst, animate: { opacity: model.liked ? 0 : 1 }, transition: heartTransition }
    const fill = {
      ...fillFirst,
      animate: { opacity: model.liked ? 1 : 0, scale: model.liked ? 1 : 0.55 },
      transition: fillTransition
    }
    const labelOptions = { ...labelFirst, animate: { opacity: model.liked ? 0 : 1 }, transition: heartTransition }
    const activeOptions = { ...activeFirst, animate: { opacity: model.liked ? 1 : 0 }, transition: heartTransition }

    const sparks =
      !reduced && model.burst > 0
        ? h.span
          .key(String(model.burst))
          .attr("class", "pointer-events-none absolute left-1/2 top-1/2 block size-0")
          .children(
            SPARKS.map((spark, i) => {
              const options = {
                initial: { x: 0, y: 0, scale: 0.6, opacity: 0.85 },
                animate: { x: spark.x, y: spark.y, scale: 1, opacity: 0 },
                transition: { duration: 0.44, delay: spark.delay, ease: EASE }
              }
              return h.span
                .key(String(i))
                .attr("class", "absolute block rounded-[0.125rem] bg-primary")
                .style({
                  width: `${spark.size}px`,
                  height: `${spark.size}px`,
                  marginLeft: `${-spark.size / 2}px`,
                  marginTop: `${-spark.size / 2}px`,
                  ...firstStyle(options)
                })
                .onMount(motion(options))
            })
          )
        : null

    return h.span
      .attr("class", `inline-flex items-center ${props.className ?? ""}`)
      .onMount(LikeHandle({ key: props.callbackKey }))
      .children(
        h.button
          .attrs({
            type: "button",
            "aria-pressed": String(model.liked) as "true" | "false",
            "aria-busy": String(model.pending) as "true" | "false",
            "aria-label": label,
            class:
              "inline-flex h-9 select-none items-center gap-2 rounded-md border border-border bg-card px-3 text-[0.8125rem] font-medium text-card-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 disabled:opacity-50"
          })
          .attr("disabled", props.disabled ? "" : undefined)
          .style({ touchAction: "manipulation" })
          .on("click", LikeMessage.ClickedLike())
          .onMount(Timer({ token: String(model.timerSeq), ms: model.timerOn ? (props.settle ?? 400) : -1 }).pipe(
            Mount.map(({ token }) => LikeMessage.SettledToggles({ token }))
          ))
          .children(
            h.span.attrs({ "aria-hidden": "true", class: "relative block size-[1.125rem]" }).children(
              h.svg
                .key("outline")
                .attrs({
                  viewBox: "0 0 24 24",
                  fill: "none",
                  stroke: "currentColor",
                  "stroke-width": "1.7",
                  "stroke-linejoin": "round",
                  class: "absolute inset-0 size-[1.125rem] text-muted-foreground"
                })
                .style(firstStyle(outlineFirst))
                .onMount(motion(outline))
                .children(h.path.attr("d", HEART)),
              h.svg
                .key("fill")
                .attrs({
                  viewBox: "0 0 24 24",
                  fill: "currentColor",
                  class: "absolute inset-0 size-[1.125rem] text-primary"
                })
                .style(firstStyle(fillFirst))
                .onMount(motion(fill))
                .children(h.path.attr("d", HEART)),
              sparks
            ),
            h.span.attrs({ "aria-hidden": "true", class: "grid" }).children(
              h.span
                .key("label")
                .attr("class", "col-start-1 row-start-1")
                .style(firstStyle(labelFirst))
                .onMount(motion(labelOptions))
                .children(label),
              h.span
                .key("active")
                .attr("class", "col-start-1 row-start-1")
                .style(firstStyle(activeFirst))
                .onMount(motion(activeOptions))
                .children(activeLabel)
            ),
            h.span
              .attrs({ "aria-hidden": "true", class: "grid overflow-hidden text-[0.75rem] tabular-nums text-muted-foreground" })
              .children(
                h.span.key("widest").attr("class", "invisible col-start-1 row-start-1").children(widest),
                model.entries.map((entry) =>
                  Presence(h, {
                    key: `count-${entry.id}`,
                    props: presence({
                      present: entry.present,
                      initial: { opacity: 0, y: reduced ? 0 : -7 },
                      animate: { opacity: 1, y: 0 },
                      exit: { opacity: 0, y: reduced ? 0 : 7 },
                      transition: reduced ? INSTANT : CROSSFADE,
                      initialOnMount: entry.first ? false : true
                    }),
                    onEmit: { ExitComplete: () => LikeMessage.FinishedCountExit({ id: entry.id }) },
                    view: (part) =>
                      (part.element(h.span.attr("class", "col-start-1 row-start-1 justify-self-end"))?.children(
                        format(entry.count)
                      ) ?? null) as any
                  })
                )
              )
          ),
        h.span
          .attrs({ role: "status", "aria-live": "polite", class: "sr-only" })
          .onMount(
            CommitRunner({
              key: props.callbackKey,
              seq: model.commit === null ? -1 : model.commit.seq,
              liked: model.commit === null ? false : model.commit.liked
            })
          )
          .children(`${format(model.settledCount)} likes, ${model.settledLiked ? "liked" : "not liked"}`)
      )
  }
})

export interface LikeBurstOptions<M> {
  /** Tells two `LikeBurst`s in one view apart. It also keys their callbacks, so keep it unique on the page. */
  readonly key: string
  readonly initialLiked?: boolean | undefined
  readonly initialCount?: number | undefined
  readonly onCommit?: LikeCommit<unknown> | undefined
  readonly onError?: ((cause: unknown) => void) | undefined
  readonly onToggle?: ((liked: boolean) => M | undefined) | undefined
  readonly settle?: number | undefined
  readonly label?: string | undefined
  readonly activeLabel?: string | undefined
  readonly format?: ((value: number) => string) | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * An optimistic like button: the heart and count change at once, a burst of
 * sparks plays on like, and `onCommit` runs once the toggles settle
 * (debounced by `settle` ms), with the last intent and an abort signal.
 */
export const LikeBurst = <M>(h: Html.H<M>, options: LikeBurstOptions<M>) => {
  const { key, onCommit, onError, onToggle, format, ...rest } = options
  callbacks.set(key, { onCommit, onError, format: format ?? DEFAULT_FORMAT })
  const props: Record<string, unknown> = { callbackKey: key }
  for (const [name, value] of Object.entries(rest)) if (value !== undefined) props[name] = value
  return LikeBurstState(h, {
    key,
    props: props as any,
    onEmit: { Toggled: ({ liked }) => onToggle?.(liked) }
  })
}
