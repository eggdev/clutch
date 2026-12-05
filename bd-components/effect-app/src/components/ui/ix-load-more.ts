import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { spin } from "./_motion-small-c"

const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const INSTANT = { duration: 0 } as const

export type LoadMoreStatus = "idle" | "loading" | "error" | "end"

const Status = Schema.Literals(["idle", "loading", "error", "end"])

export type LoadMoreLabels = Record<LoadMoreStatus, string>

const DEFAULT_LABELS = {
  idle: "Load more",
  loading: "Loading",
  error: "Couldn’t load. Try again",
  end: "You’re all caught up"
} satisfies LoadMoreLabels

const ORDER: ReadonlyArray<LoadMoreStatus> = ["idle", "loading", "error", "end"]

const TONE = {
  idle: "text-foreground",
  loading: "text-muted-foreground",
  error: "text-destructive",
  end: "text-muted-foreground"
} satisfies Record<LoadMoreStatus, string>

const LoadMoreMessage = UiSchema.TaggedEnum({
  Pressed: {},
  /** The sentinel came into view. */
  SentinelEntered: {},
  /** The sentinel left the view. */
  SentinelLeft: {}
})

export const LoadMoreEvents = UiSchema.TaggedEnum({
  /**
   * `onLoad`: a page is wanted. `manual` is true for the button and false for
   * the sentinel; give both to `loadMore.request`, which keeps the budget.
   */
  LoadRequested: { manual: Schema.Boolean },
  /** The sentinel left the view: `loadMore.sentinelLeft` resets the auto-load budget. */
  SentinelLeft: {}
})

/**
 * `useLoadMore`'s sentinel: an IntersectionObserver on the 1px line above the
 * button. It reports when the line comes into view and when it leaves, and
 * looks again when a page lands (`reobserve`); the budget (`maxAutoLoads`,
 * the pause after an error) lives in the hook's state, `loadMore`.
 */
const AutoLoad = Mount.makeStream(
  "IxLoadMoreSentinel",
  {
    args: {
      auto: Schema.Boolean,
      status: Status,
      rootId: Schema.String,
      rootMargin: Schema.String
    }
  },
  (node: unknown, args, changes) =>
    Stream.callback<typeof LoadMoreMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof Element) || typeof IntersectionObserver === "undefined") return
        let current = args
        let observer: IntersectionObserver | undefined

        const observe = () => {
          observer?.disconnect()
          observer = undefined
          if (!current.auto || current.status === "end") return
          const root = current.rootId === "" ? null : document.getElementById(current.rootId)
          observer = new IntersectionObserver(
            (entries) => {
              const entry = entries[entries.length - 1]
              if (entry === undefined) return
              Queue.offerUnsafe(queue, entry.isIntersecting ? LoadMoreMessage.SentinelEntered() : LoadMoreMessage.SentinelLeft())
            },
            { root, rootMargin: current.rootMargin, threshold: 0 }
          )
          observer.observe(node)
        }

        observe()
        yield* Effect.addFinalizer(() => Effect.sync(() => observer?.disconnect()))

        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            const previous = current
            current = next
            if (
              next.auto !== previous.auto ||
              (next.status === "end") !== (previous.status === "end") ||
              next.rootId !== previous.rootId ||
              next.rootMargin !== previous.rootMargin
            ) {
              observe()
            } else if (previous.status === "loading" && next.status === "idle" && observer !== undefined) {
              // `reobserve`: look at the sentinel again now that the page landed.
              observer.unobserve(node)
              observer.observe(node)
            }
          })
        ).pipe(Effect.forkScoped)
      })
    )
)

const mark = (h: Html.H<any>, status: LoadMoreStatus, still: boolean) => {
  const svg = (children: ReadonlyArray<unknown>) =>
    (h.svg as any)
      .attrs({ width: "11", height: "11", viewBox: "0 0 11 11", fill: "none", "aria-hidden": "true", class: "shrink-0" })
      .children(...children)
  switch (status) {
    case "idle":
      return svg([
        h.path.attrs({
          d: "M2.6 4.2 5.5 7.1 8.4 4.2",
          stroke: "currentColor",
          "stroke-width": "1.6",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        } as any)
      ])
    case "end":
      return svg([
        h.path.attrs({
          d: "M2.2 5.7 4.5 8 8.8 3",
          stroke: "currentColor",
          "stroke-width": "1.6",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        } as any)
      ])
    case "error":
      return svg([
        h.path.attrs({ d: "M5.5 2.4v3.4", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" } as any),
        h.rect.attrs({ x: "4.7", y: "7.5", width: "1.6", height: "1.6", rx: "0.4", fill: "currentColor" } as any)
      ])
    case "loading":
      return svg([
        h.circle.attrs({
          cx: "5.5",
          cy: "5.5",
          r: "3.9",
          stroke: "currentColor",
          "stroke-width": "1.5",
          opacity: "0.25"
        } as any),
        h.path.attrs({
          d: "M5.5 1.6a3.9 3.9 0 0 1 3.9 3.9",
          stroke: "currentColor",
          "stroke-width": "1.5",
          "stroke-linecap": "round"
        } as any)
      ]).style({ transformOrigin: "50% 50%" }).onMount(spin(!still, 0.7, true))
  }
}

const LoadMoreState = Html.component({
  name: "IxLoadMore",
  props: Schema.Struct({
    status: Status,
    auto: Schema.Boolean,
    rootId: Schema.String,
    rootMargin: Schema.String,
    labels: Schema.Record(Schema.String, Schema.String),
    className: Schema.String
  }),
  model: Schema.Null,
  message: LoadMoreMessage,
  events: LoadMoreEvents
}).make({
  init: () => null,
  update: {
    Pressed: ($) =>
      $.props.status === "loading" || $.props.status === "end"
        ? $.model
        : $.emit(LoadMoreEvents.LoadRequested({ manual: true })),
    SentinelEntered: ($) => $.emit(LoadMoreEvents.LoadRequested({ manual: false })),
    SentinelLeft: ($) => $.emit(LoadMoreEvents.SentinelLeft())
  },
  view: (h) => {
    const { status, auto, rootId, rootMargin, className } = h.props
    const reduced = reducedMotion()
    const fade = reduced ? INSTANT : CROSSFADE
    const text = { ...DEFAULT_LABELS, ...h.props.labels } as LoadMoreLabels
    const inert = status === "loading" || status === "end"

    const lift = { initial: false as const, animate: { y: status === "loading" ? 1 : 0 }, transition: fade }

    return h.div.class(`relative flex w-full justify-center ${className}`).children(
      h.div
        .attr("aria-hidden", "true")
        .class("pointer-events-none absolute inset-x-0 top-0 h-px")
        .onMount(AutoLoad({ auto, status, rootId, rootMargin })),
      h.button
        .attr("type", "button")
        .attr("aria-busy", status === "loading" ? "true" : undefined)
        .attr("aria-disabled", inert ? "true" : undefined)
        .attr("aria-label", text[status])
        .on("click", LoadMoreMessage.Pressed())
        .attr(
          "class",
          `group relative inline-flex h-8 select-none items-center justify-center rounded-md px-3 text-[0.7813rem] font-medium outline-none transition-[background-color,box-shadow,transform] duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${
            inert ? "cursor-default" : "cursor-pointer hover:bg-muted active:translate-y-px"
          }`
        )
        .style({ touchAction: "manipulation" })
        .children(
          h.span
            .attr("aria-hidden", "true")
            .class("relative grid place-items-center")
            .style(firstStyle(lift))
            .onMount(motion(lift))
            .children(
              ORDER.map((s) => {
                const face = {
                  initial: false as const,
                  animate:
                    s === status
                      ? { opacity: 1, y: 0, filter: "blur(0px)" }
                      : { opacity: 0, y: 3, filter: "blur(3px)" },
                  transition: fade
                }
                return h.span
                  .key(s)
                  .class(`col-start-1 row-start-1 flex items-center gap-1.5 whitespace-nowrap ${TONE[s]}`)
                  .style(firstStyle(face))
                  .onMount(motion(face))
                  .children(mark(h, s, !(status === "loading" && !reduced)), text[s])
              })
            )
        ),
      h.span
        .attr("role", "status")
        .attr("aria-live", "polite")
        .attr("aria-atomic", "true")
        .class("sr-only")
        .children(status === "error" || status === "end" ? text[status] : "")
    )
  }
})

export interface LoadMoreOptions<M> {
  /** Tells two loaders in one view apart. */
  readonly key?: string | undefined
  /**
   * The loader's state, owned by the caller (the promise `onLoad` returns in
   * React): "loading" while a page is fetched, "error" when it failed, "end"
   * when the list is exhausted (`false` result or `hasMore: false`).
   */
  readonly status: LoadMoreStatus
  /**
   * `onLoad`: a page is wanted, from the button (`manual`) or the sentinel.
   * Pass it to `loadMore.request`, which decides whether a load starts.
   */
  readonly onLoad: (manual: boolean) => M | undefined
  /** The sentinel left the view: `loadMore.sentinelLeft` resets the auto-load budget. */
  readonly onSentinelLeave?: (() => M | undefined) | undefined
  readonly auto?: boolean | undefined
  /** `rootRef`: the id of the scroll container the sentinel is observed in. */
  readonly rootId?: string | undefined
  readonly rootMargin?: string | undefined
  readonly labels?: Partial<LoadMoreLabels> | undefined
  readonly className?: string | undefined
}

/**
 * A "Load more" button with an optional infinite-scroll sentinel and
 * crossfading idle, loading, error and end faces.
 */
export const LoadMore = <M>(h: Html.H<M>, options: LoadMoreOptions<M>) =>
  LoadMoreState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      status: options.status,
      auto: options.auto ?? true,
      rootId: options.rootId ?? "",
      rootMargin: options.rootMargin ?? "600px 0px",
      labels: (options.labels ?? {}) as Record<string, string>,
      className: options.className ?? ""
    },
    onEmit: {
      LoadRequested: ({ manual }: { manual: boolean }) => options.onLoad(manual),
      SentinelLeft: () => options.onSentinelLeave?.()
    }
  } as any)


// -----------------------------------------------------------------------------
// useLoadMore
// -----------------------------------------------------------------------------

/**
 * The state `useLoadMore` keeps in refs and state: the phase, whether the list
 * ended, the auto-load budget (`runs`, `blocked`, `paused`) and the id of the
 * load in flight.
 */
export const LoadMoreHook = Schema.Struct({
  phase: Schema.Literals(["idle", "loading", "error"]),
  ended: Schema.Boolean,
  paused: Schema.Boolean,
  runs: Schema.Number,
  blocked: Schema.Boolean,
  seq: Schema.Number
})
export type LoadMoreHook = typeof LoadMoreHook.Type

export const loadMoreHookInit = (): LoadMoreHook => ({
  phase: "idle",
  ended: false,
  paused: false,
  runs: 0,
  blocked: false,
  seq: 0
})

export interface LoadMoreRequestOptions {
  /** True for the button, false for the sentinel. */
  readonly manual: boolean
  /** `hasMore` (true by default): a list that has no more refuses every load. */
  readonly hasMore?: boolean | undefined
  /** `maxAutoLoads` (3 by default): pages the sentinel may load in a row. */
  readonly maxAutoLoads?: number | undefined
}

/**
 * `useLoadMore` as functions over the state the caller keeps in its Model. The
 * caller's `update` runs them; what `onLoad` did in React (fetch a page, say
 * whether the list is exhausted) is a Command the caller runs when `request`
 * returns an id, and its message calls `loaded` or `failed` with that id:
 *
 * ```ts
 * LoadRequested: ($, { manual }) => {
 *   const [hook, id] = loadMore.request($.model.hook, { manual })
 *   return id === null ? $.evolve({ hook: () => hook }) : $.evolve({ hook: () => hook }).run(Fetch.make({ id }))
 * },
 * PageLanded: ($, { id, more }) => $.evolve({ hook: (s) => loadMore.loaded(s, id, more), items: ... }),
 * PageFailed: ($, { id }) => $.evolve({ hook: (s) => loadMore.failed(s, id) }),
 * SentinelLeft: ($) => $.evolve({ hook: (s) => loadMore.sentinelLeft(s) })
 * ```
 *
 * and the view passes `status: loadMore.status(model.hook)` to `LoadMore`.
 */
export const loadMore = {
  /**
   * `run(manual)` (and `load()`, which is `run(true)`): starts a load unless
   * one is in flight, the list ended or there is no more. A press resets the
   * budget; the sentinel stops after an error, and pauses at `maxAutoLoads`.
   * Returns the id of the load to run, or `null` when none starts.
   */
  request: (state: LoadMoreHook, options: LoadMoreRequestOptions): readonly [LoadMoreHook, number | null] => {
    const hasMore = options.hasMore ?? true
    const maxAutoLoads = options.maxAutoLoads ?? 3
    if (state.phase === "loading" || state.ended || !hasMore) return [state, null]
    let next = state
    if (options.manual) {
      next = { ...next, runs: 0, blocked: false, paused: false }
    } else {
      if (next.blocked) return [state, null]
      if (next.runs >= maxAutoLoads) return [{ ...next, paused: true }, null]
      next = { ...next, runs: next.runs + 1 }
    }
    const seq = next.seq + 1
    return [{ ...next, phase: "loading", seq }, seq]
  },
  /** The page landed. `false` is the original's `false` result: the list is exhausted. */
  loaded: (state: LoadMoreHook, id: number, result: boolean | void = true): LoadMoreHook => {
    if (id !== state.seq) return state
    return result === false ? { ...state, phase: "idle", ended: true } : { ...state, phase: "idle" }
  },
  /** The load failed (`onError` is the caller's); the sentinel stops until a press. */
  failed: (state: LoadMoreHook, id: number): LoadMoreHook =>
    id !== state.seq ? state : { ...state, phase: "error", blocked: true },
  /** The sentinel left the view: the budget starts over. */
  sentinelLeft: (state: LoadMoreHook): LoadMoreHook => ({ ...state, runs: 0, paused: false }),
  /** `hasMore` changed: a list that has more again is no longer ended. */
  hasMoreChanged: (state: LoadMoreHook, hasMore: boolean): LoadMoreHook =>
    hasMore ? { ...state, ended: false } : state,
  /** `status`: `"end"` once the list ended or has no more. */
  status: (state: LoadMoreHook, hasMore = true): LoadMoreStatus => (state.ended || !hasMore ? "end" : state.phase)
}
