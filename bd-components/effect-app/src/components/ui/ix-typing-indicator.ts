import { animate, motionValue } from "motion"
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Presence, presence, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior } from "./_motion-small.ts"
import { styleText, Timer } from "./_motion-small-b.ts"

// TypingIndicator: chat typing bubble with a waving three-dot loop and multi-typist presence roster. Restyled onto the
// catalog's semantic tokens so every design system themes it.

const WAVE_MS = 1.25

const SURFACE = { type: "spring", stiffness: 380, damping: 30, mass: 0.8 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const EASE = [0.23, 1, 0.32, 1] as const
const LEAVE = [0.4, 0, 1, 1] as const
const INSTANT = { duration: 0 } as const

const SEND_MS = 340

// -----------------------------------------------------------------------------
// useTypingPresence
// -----------------------------------------------------------------------------

export type UseTypingPresenceOptions = {
  timeout?: number
  minVisible?: number
}

/** The roster of who is typing, as plain data: `useTypingPresence`'s refs and state. */
export type TypingRoster = {
  /** Who was heard from, and when (`seen`), in the order they started. */
  readonly seen: ReadonlyArray<readonly [string, number]>
  /** The roster on screen (`shown`), kept up to `minVisible` ms after it empties. */
  readonly shown: ReadonlyArray<string>
  readonly shownAt: number
  readonly typists: ReadonlyArray<string>
  readonly beat: number
  readonly sending: boolean
  /** A new sweep timer is wanted: `sweepMs` below zero means none. */
  readonly sweepSeq: number
  readonly sweepMs: number
  /** The release timer after `send`. */
  readonly releaseSeq: number
  readonly releasing: boolean
}

export const emptyRoster: TypingRoster = {
  seen: [],
  shown: [],
  shownAt: 0,
  typists: [],
  beat: 0,
  sending: false,
  sweepSeq: 0,
  sweepMs: -1,
  releaseSeq: 0,
  releasing: false
}

/** `commit(bump)`: drops expired typists, picks the roster to show, and plans the next sweep. */
const commit = (state: TypingRoster, bump: boolean, now: number, { timeout = 3000, minVisible = 900 }: UseTypingPresenceOptions): TypingRoster => {
  const seen = state.seen.filter(([, at]) => at + timeout > now)

  let next = Infinity
  for (const [, at] of seen) next = Math.min(next, at + timeout)

  let roster: ReadonlyArray<string> = seen.map(([name]) => name)
  if (roster.length === 0 && state.shown.length > 0) {
    const until = state.shownAt + minVisible
    if (until > now) {
      roster = state.shown
      next = Math.min(next, until)
    }
  }

  const changed = roster.length !== state.shown.length || roster.some((name, i) => name !== state.shown[i])
  const shownAt = changed && state.shown.length === 0 ? now : state.shownAt
  const shown = changed ? roster : state.shown

  const typists = changed ? roster : state.typists
  const beat = changed && roster.length === 0 ? 0 : bump ? state.beat + 1 : state.beat

  return {
    ...state,
    seen,
    shown,
    shownAt,
    typists: changed || bump ? typists : state.typists,
    beat: changed || bump ? beat : state.beat,
    sweepSeq: state.sweepSeq + 1,
    sweepMs: next === Infinity ? -1 : Math.max(24, next - now)
  }
}

export const typingPing = (state: TypingRoster, name: string, now: number, options: UseTypingPresenceOptions = {}): TypingRoster => {
  let base = state
  if (state.releasing) {
    base = { ...state, releasing: false, sending: false, shown: [], shownAt: 0 }
  }
  const seen = base.seen.some(([n]) => n === name)
    ? base.seen.map(([n, at]) => (n === name ? ([n, now] as const) : ([n, at] as const)))
    : [...base.seen, [name, now] as const]
  return commit({ ...base, seen }, true, now, options)
}

export const typingClear = (state: TypingRoster, name: string, now: number, options: UseTypingPresenceOptions = {}): TypingRoster =>
  state.seen.some(([n]) => n === name)
    ? commit({ ...state, seen: state.seen.filter(([n]) => n !== name) }, false, now, options)
    : state

export const typingSend = (state: TypingRoster, name: string): TypingRoster => {
  if (!state.seen.some(([n]) => n === name) && !state.shown.includes(name)) return state
  return {
    ...state,
    seen: state.seen.filter(([n]) => n !== name),
    sweepSeq: state.sweepSeq + 1,
    sweepMs: -1,
    sending: true,
    releasing: true,
    releaseSeq: state.releaseSeq + 1
  }
}

export const typingRelease = (state: TypingRoster, now: number, options: UseTypingPresenceOptions = {}): TypingRoster => {
  const released: TypingRoster = {
    ...state,
    releasing: false,
    sending: false,
    shown: [],
    shownAt: 0,
    typists: [],
    beat: 0
  }
  return state.seen.length > 0 ? commit(released, false, now, options) : released
}

export const typingReset = (state: TypingRoster): TypingRoster => ({
  ...emptyRoster,
  sweepSeq: state.sweepSeq + 1,
  releaseSeq: state.releaseSeq + 1
})

const RosterMessage = UiSchema.TaggedEnum({
  Ping: { name: Schema.String },
  Send: { name: Schema.String },
  Clear: { name: Schema.String },
  Reset: {},
  Swept: { seq: Schema.Number },
  Released: { seq: Schema.Number }
})

const RosterStruct = Schema.Struct({
  seen: Schema.Array(Schema.Tuple([Schema.String, Schema.Number])),
  shown: Schema.Array(Schema.String),
  shownAt: Schema.Number,
  typists: Schema.Array(Schema.String),
  beat: Schema.Number,
  sending: Schema.Boolean,
  sweepSeq: Schema.Number,
  sweepMs: Schema.Number,
  releaseSeq: Schema.Number,
  releasing: Schema.Boolean
})

/**
 * `useTypingPresence`: the state component that keeps the roster. In its
 * `view` callback, `typists`, `beat` and `sending` are the hook's, and
 * `ping`, `send`, `clear` and `reset` are decorators that make a builder
 * run that command on click: `api.ping("Ada")(h.button)`.
 */
export const TypingPresenceState = Html.component({
  name: "IxTypingPresence",
  props: Schema.Struct({ timeout: Schema.Number, minVisible: Schema.Number }),
  model: RosterStruct,
  message: RosterMessage
}).make({
  init: () => emptyRoster as any,
  update: {
    Ping: ($, { name }) => $.evolve(typingPing($.model as any, name, Date.now(), $.props) as any),
    Send: ($, { name }) => $.evolve(typingSend($.model as any, name) as any),
    Clear: ($, { name }) => $.evolve(typingClear($.model as any, name, Date.now(), $.props) as any),
    Reset: ($) => $.evolve(typingReset($.model as any) as any),
    Swept: ($, { seq }) => ($.model.sweepSeq === seq ? $.evolve(commit($.model as any, false, Date.now(), $.props) as any) : $.model),
    Released: ($, { seq }) =>
      $.model.releaseSeq === seq && $.model.releasing ? $.evolve(typingRelease($.model as any, Date.now(), $.props) as any) : $.model
  },
  parts: (p, model) => {
    const on = (message: any) => p.part((b: any) => b.on("click", message))
    const timers = Timer({ token: `sweep-${model.sweepSeq}`, ms: model.sweepMs }).pipe(
      Mount.map(() => RosterMessage.Swept({ seq: model.sweepSeq }))
    )
    const release = Timer({ token: `release-${model.releaseSeq}`, ms: model.releasing ? SEND_MS : -1 }).pipe(
      Mount.map(() => RosterMessage.Released({ seq: model.releaseSeq }))
    )
    return {
      typists: model.typists as Array<string>,
      beat: model.beat,
      sending: model.sending,
      /** Put on one element of the view: it runs the sweep timer. */
      sweep: p.part((b: any) => b.onMount(timers)),
      /** Put on another element: it runs the release timer after `send`. */
      release: p.part((b: any) => b.onMount(release)),
      ping: (name: string) => on(RosterMessage.Ping({ name })),
      send: (name: string) => on(RosterMessage.Send({ name })),
      clear: (name: string) => on(RosterMessage.Clear({ name })),
      reset: () => on(RosterMessage.Reset())
    }
  }
})

export interface TypingPresenceOptions extends UseTypingPresenceOptions {
  /** Tells two instances in one view apart. */
  readonly key: string
  /** Builds the view from the hook's values and decorators (see `TypingPresenceState`). */
  readonly view: (api: any) => any
}

/**
 * `useTypingPresence` as a wrapper: the roster's timers run on two
 * `display: contents` elements around the view, so it needs no layout of its own.
 */
export const TypingPresence = <M>(h: Html.H<M>, o: TypingPresenceOptions) =>
  TypingPresenceState(h, {
    key: o.key,
    props: { timeout: o.timeout ?? 3000, minVisible: o.minVisible ?? 900 },
    view: (s: any) =>
      s.sweep(h.div.key("sweep").attr("class", "contents")).children(
        s.release(h.div.key("release").attr("class", "contents")).children(o.view(s))
      )
  } as any)

// -----------------------------------------------------------------------------
// The indicator
// -----------------------------------------------------------------------------

function describe(names: ReadonlyArray<string>, max: number): string {
  if (names.length === 0) return ""

  const head = names.slice(0, Math.max(1, max))
  const rest = names.length - head.length

  if (rest > 0) {
    return `${head.join(", ")} and ${rest} ${rest === 1 ? "other" : "others"} are typing`
  }
  if (head.length === 1) return `${head[0]} is typing`

  return `${head.slice(0, -1).join(", ")} and ${head[head.length - 1]} are typing`
}

export { describe as describeTyping }

const lifted = (wave: number, index: number) => {
  let distance = (wave - index) % 3
  if (distance < 0) distance += 3
  if (distance > 1.5) distance -= 3
  return Math.max(0, 1 - Math.abs(distance))
}

const dotStyle = (wave: number, index: number): Record<string, string> => {
  const lift = lifted(wave, index)
  const scale = 0.74 + (1 - 0.74) * lift
  const opacity = 0.32 + (1 - 0.32) * lift
  return { opacity: String(opacity), transform: scale === 1 ? "none" : `scale(${scale})` }
}

/**
 * The wave: a clock that counts 0 to 3 in `WAVE_MS` seconds and loops while
 * the bubble is active (`useMotionValue` + `animate`). Every frame it writes
 * each dot's scale and opacity from it. Put it on the first dot.
 */
const Wave = behavior("IxTypingWave", { active: Schema.Boolean }, ({ node, args }) => {
  const dots = Array.from(node.parentElement?.children ?? []) as Array<HTMLElement>
  const wave = motionValue(0)
  const render = (w: number) => {
    dots.forEach((dot, i) => {
      const style = dotStyle(w, i)
      dot.style.opacity = style.opacity!
      dot.style.transform = style.transform!
    })
  }
  const stop = wave.on("change", render)
  if (!args.active) {
    wave.jump(0)
    render(0)
    return () => stop()
  }
  const controls = animate(wave, 3, { duration: WAVE_MS, ease: "linear", repeat: Infinity, repeatType: "loop" })
  return () => {
    controls.stop()
    stop()
  }
})

const TypingMessage = UiSchema.TaggedEnum({
  Announced: { token: Schema.String },
  Gone: { key: Schema.String }
})

/** What each instance last drew: the label that was on screen, and the ones still leaving. */
const labels = new Map<
  string,
  { shown: string | null; leaving: Set<string>; bubbleFirst: boolean | undefined; labelFirst: string | null | undefined }
>()

const IndicatorState = Html.component({
  name: "IxTypingIndicator",
  props: Schema.Struct({
    uid: Schema.String,
    typists: Schema.Array(Schema.String),
    sending: Schema.Boolean,
    max: Schema.Number,
    size: Schema.Number,
    showLabel: Schema.Boolean,
    announceAfter: Schema.Number,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ announced: Schema.String, gone: Schema.Number }),
  message: TypingMessage
}).make({
  init: ($) => ({ announced: describe($.props.typists, $.props.max), gone: 0 }),
  update: {
    Announced: ($, { token }) => ($.model.announced === token ? $.model : $.evolve({ announced: token })),
    Gone: ($, { key }) => {
      labels.get($.props.uid)?.leaving.delete(key)
      return $.evolve({ gone: $.model.gone + 1 })
    }
  },
  view: (h, model) => {
    const { uid, typists, sending, max, size, showLabel, announceAfter, className } = h.props
    const reduced = reducedMotion()
    const label = describe(typists, max)
    const active = typists.length > 0

    const width = Math.round(size * 2)
    const dot = Math.round(size * 0.23)
    const gap = Math.round(size * 0.15)
    const radius = Math.round(size * 0.47)

    let memory = labels.get(uid)
    if (memory === undefined) {
      memory = { shown: null, leaving: new Set(), bubbleFirst: undefined, labelFirst: undefined }
      labels.set(uid, memory)
    }
    const current = label && !sending ? label : null
    // `<AnimatePresence initial={false}>`: what is there at the first render skips its entrance, and only that.
    if (memory.bubbleFirst === undefined) memory.bubbleFirst = active
    if (memory.labelFirst === undefined) memory.labelFirst = current
    if (!active) memory.bubbleFirst = false
    if (current !== memory.labelFirst) memory.labelFirst = null
    if (memory.shown !== null && memory.shown !== current) memory.leaving.add(memory.shown)
    if (current !== null) memory.leaving.delete(current)
    memory.shown = current
    const entries = [
      ...[...memory.leaving].map((text) => ({ text, present: false })),
      ...(current === null ? [] : [{ text: current, present: true }])
    ]
    const bubbleFromStart = memory.bubbleFirst
    const labelFromStart = memory.labelFirst

    const bubble = Presence(h as any, {
      key: `${uid}-bubble`,
      props: presence({
        present: active,
        initial: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.74 },
        animate: sending && !reduced ? { opacity: 0, scale: 0.45, y: 0 } : { opacity: 1, scale: 1, y: 0 },
        exit: reduced
          ? { opacity: 0, transition: INSTANT }
          : { opacity: 0, scale: 0.4, transition: { duration: 0.26, ease: EASE } },
        transition: reduced
          ? INSTANT
          : sending
          ? { duration: SEND_MS / 1000, ease: LEAVE }
          : { ...SURFACE, opacity: { duration: 0.18, ease: EASE } },
        initialOnMount: bubbleFromStart ? false : true,
        style: { "border-radius": `${radius}px`, "transform-origin": "0% 100%", gap: `${gap}px` }
      }),
      view: (p: any) =>
        p
          .element(h.div.attr("aria-hidden", "true").attr("class", "absolute inset-0 flex items-center justify-center bg-muted"))
          ?.children(
            [0, 1, 2].map((i) =>
              reduced
                ? h.span
                  .key(`${uid}-dot-${i}`)
                  .attr("class", "block rounded-full bg-muted-foreground opacity-80")
                  .style({ width: `${dot}px`, height: `${dot}px` })
                : (i === 0 ? h.span.onMount(Wave({ active })) : h.span)
                  .key(`${uid}-dot-${i}`)
                  .attr("class", "block rounded-full bg-muted-foreground")
                  .attr("style", styleText({ width: `${dot}px`, height: `${dot}px` }, dotStyle(0, i)))
            )
          )
    } as any)

    return h.div
      .attr("class", cn("inline-flex max-w-full items-end gap-3", className))
      .style({ height: `${size}px` })
      .children(
        h.div
          .key("bubble")
          .attr("class", "relative shrink-0")
          .style({ width: `${width}px`, height: `${size}px` })
          .children(bubble as any),
        showLabel
          ? h.span
            .key("label")
            .attr("class", "grid min-w-0 flex-1")
            .style({ height: `${size * 0.6}px` })
            .children(
              entries.map((entry) =>
                Presence(h as any, {
                  key: `${uid}-label-${entry.text}`,
                  props: presence({
                    present: entry.present,
                    initial: reduced ? { opacity: 0 } : { opacity: 0, y: 7 },
                    animate: { opacity: 1, y: 0 },
                    exit: reduced ? { opacity: 0 } : { opacity: 0, y: -7 },
                    transition: reduced ? INSTANT : CROSSFADE,
                    initialOnMount: entry.text === labelFromStart ? false : true
                  }),
                  onEmit: { ExitComplete: () => TypingMessage.Gone({ key: entry.text }) },
                  view: (p: any) =>
                    p
                      .element(
                        h.span
                          .attr("aria-hidden", "true")
                          .attr("class", "col-start-1 row-start-1 self-center truncate text-[0.8125rem] text-muted-foreground")
                      )
                      ?.children(entry.text)
                } as any)
              ) as any
            )
          : "",
        h.span
          .key("status")
          .attrs({ role: "status", "aria-live": "polite", "aria-atomic": "true" })
          .attr("class", "sr-only")
          .onMount(Timer({ token: label, ms: announceAfter }).pipe(Mount.map((t) => TypingMessage.Announced({ token: t.token }))))
          .children(model.announced)
      )
  }
})

export interface TypingIndicatorOptions {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly typists: ReadonlyArray<string>
  readonly sending?: boolean | undefined
  readonly max?: number | undefined
  readonly size?: number | undefined
  readonly showLabel?: boolean | undefined
  readonly announceAfter?: number | undefined
  readonly className?: string | undefined
}

/** A chat bubble with three waving dots and a label that names who is typing. */
export const TypingIndicator = <M>(h: Html.H<M>, o: TypingIndicatorOptions) =>
  IndicatorState(h, {
    key: o.key,
    props: {
      uid: h.id("typing-indicator", o.key),
      typists: [...o.typists],
      sending: o.sending ?? false,
      max: o.max ?? 2,
      size: o.size ?? 34,
      showLabel: o.showLabel ?? true,
      announceAfter: o.announceAfter ?? 700,
      ...(o.className === undefined ? {} : { className: o.className })
    }
  })
