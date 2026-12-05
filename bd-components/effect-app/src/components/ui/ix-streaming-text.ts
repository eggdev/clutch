import { animate } from "motion"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { motion, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, freeze } from "./_motion-small.ts"

const CHARS_PER_TOKEN = 4

const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const

const MAX_FRAME_DELTA = 64

export type StreamingTextStatus = "idle" | "streaming" | "paused" | "done"

export type StreamingToken = { word: string; gap: string }

/** `useStreamingText`'s `tokens`: the words of the text, each with the whitespace after it. */
export function streamingTokens(text: string): StreamingToken[] {
  const tokens: StreamingToken[] = []
  for (const part of text.split(/(\s+)/)) {
    if (!part) continue
    if (part.trim() === "") {
      const last = tokens[tokens.length - 1]
      if (last) last.gap += part
      else tokens.push({ word: "", gap: part })
      continue
    }
    tokens.push({ word: part, gap: "" })
  }
  return tokens
}

const StreamStatus = Schema.Literals(["idle", "streaming", "paused", "done"])

const StreamMessage = UiSchema.TaggedEnum({
  Advance: { by: Schema.Number },
  Start: {},
  Pause: {},
  Skip: {},
  Reset: {},
  Replay: {},
  Retext: {}
})

export const StreamingTextEvents = UiSchema.TaggedEnum({
  Done: {}
})

/**
 * The frame loop of the effect that runs while the status is `streaming`: each
 * animation frame adds up the time since the last one (at most
 * `MAX_FRAME_DELTA`) and sends the characters that time buys. Reduced motion
 * skips straight to the end.
 */
const Ticker = behavior(
  "IxStreamingTicker",
  { streaming: Schema.Boolean, tps: Schema.Number, reduced: Schema.Boolean },
  ({ args, send }) => {
    if (args.reduced) {
      send(StreamMessage.Skip() as never)
      return
    }
    if (!args.streaming) return
    // Reaching the end (or starting at it) is the update's call: it knows the cursor.
    send(StreamMessage.Advance({ by: 0 }) as never)

    const interval = 1000 / Math.max(1, args.tps * CHARS_PER_TOKEN)
    let frame = 0
    let last = performance.now()
    let carry = 0

    const tick = (now: number) => {
      carry += Math.min(now - last, MAX_FRAME_DELTA)
      last = now

      if (carry >= interval) {
        const advance = Math.floor(carry / interval)
        carry -= advance * interval
        send(StreamMessage.Advance({ by: advance }) as never)
      }

      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }
)

/** The effect on `[text, autoStart]`: a change of either starts over. */
const Retext = behavior(
  "IxStreamingRetext",
  { text: Schema.String, autoStart: Schema.Boolean },
  ({ args, send }) => {
    let current = args
    return Object.assign(() => undefined, {
      update: (next: typeof args) => {
        if (next.text === current.text && next.autoStart === current.autoStart) return
        current = next
        send(StreamMessage.Retext() as never)
      }
    })
  },
  { restart: "update" }
)

/**
 * The caret: it blinks (`opacity [1, 1, 0, 0]`, looping with no end) while the
 * stream is idle or paused, and otherwise fades to its resting opacity. The
 * loop needs a real `Infinity`, which `motion()` options cannot carry.
 */
const Caret = behavior(
  "IxStreamingCaret",
  { blink: Schema.Boolean, done: Schema.Boolean },
  ({ node, args }) => {
    let controls: { stop: () => void } | undefined
    const run = (next: typeof args, first: boolean) => {
      controls?.stop()
      controls = undefined
      if (next.blink) {
        const loop = animate(node, { opacity: [1, 1, 0, 0] }, {
          duration: 1.06,
          times: [0, 0.45, 0.5, 0.95],
          repeat: Infinity,
          ease: "linear"
        })
        // As `initial={false}` leaves it: the last keyframe is the resting style under the loop.
        controls = loop
        node.style.opacity = "0"
      } else if (first) {
        node.style.opacity = next.done ? "0" : "1"
      } else {
        controls = animate(node, { opacity: next.done ? 0 : 1 }, CROSSFADE)
      }
    }
    let current = args
    run(args, true)
    return Object.assign(() => controls?.stop(), {
      update: (next: typeof args) => {
        if (next.blink === current.blink && next.done === current.done) return
        current = next
        run(next, false)
      }
    })
  },
  { restart: "update" }
)

/**
 * `useStreamingText`: the cursor and the status of one stream. In the `view`
 * callback `tokens`, `index`, `total`, `status` and `visible` are the hook's
 * values, and `start`, `pause`, `skip`, `reset` are decorators that make a
 * builder run that command on click: `api.skip(h.button)`.
 */
export const StreamingTextState = Html.component({
  name: "IxStreamingText",
  props: Schema.Struct({
    uid: Schema.String,
    text: Schema.String,
    tokensPerSecond: Schema.Number,
    autoStart: Schema.Boolean
  }),
  model: Schema.Struct({ index: Schema.Number, status: StreamStatus }),
  message: StreamMessage,
  events: StreamingTextEvents
}).make({
  init: ($) => ({ index: 0, status: $.props.autoStart ? ("streaming" as const) : ("idle" as const) }),
  update: {
    Advance: ($, { by }) => {
      if ($.model.status !== "streaming") return $.model
      const total = $.props.text.length
      const next = Math.min(total, $.model.index + by)
      if (next < total) return next === $.model.index ? $.model : $.evolve({ index: next })
      return $.evolve({ index: total, status: "done" }).emit(StreamingTextEvents.Done())
    },
    Start: ($) => ($.model.status === "idle" || $.model.status === "paused" ? $.evolve({ status: "streaming" }) : $.model),
    Pause: ($) => ($.model.status === "streaming" ? $.evolve({ status: "paused" }) : $.model),
    Skip: ($) => {
      const total = $.props.text.length
      const done = $.evolve({ index: total, status: "done" })
      return $.model.status === "done" ? done : done.emit(StreamingTextEvents.Done())
    },
    Reset: ($) => $.evolve({ index: 0, status: $.props.autoStart ? "streaming" : "idle" }),
    Replay: ($) => $.evolve({ index: 0, status: "streaming" }),
    Retext: ($) => $.evolve({ index: 0, status: $.props.autoStart ? "streaming" : "idle" })
  },
  parts: (p, model) => {
    const text = p.props.text
    return {
      tokens: streamingTokens(text),
      index: model.index,
      total: text.length,
      status: model.status as StreamingTextStatus,
      visible: text.slice(0, model.index),
      start: p.part((b: any) => b.on("click", StreamMessage.Start())),
      pause: p.part((b: any) => b.on("click", StreamMessage.Pause())),
      skip: p.part((b: any) => b.on("click", StreamMessage.Skip())),
      reset: p.part((b: any) => b.on("click", StreamMessage.Reset())),
      /** The button of the example: Skip while the stream runs, Replay once it is done. */
      press: p.part((b: any) =>
        b.on("click", model.status === "done" ? StreamMessage.Replay() : StreamMessage.Skip())),
      /** Put on one element of the view: it runs the frame loop. */
      ticker: p.part((b: any) =>
        b.onMount(Ticker({ streaming: model.status === "streaming", tps: p.props.tokensPerSecond, reduced: reducedMotion() }))),
      /** Put on another element: it restarts the stream when the text or `autoStart` changes. */
      retext: p.part((b: any) => b.onMount(Retext({ text, autoStart: p.props.autoStart })))
    }
  }
})

export interface StreamingTextOptions<M> {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly text: string
  readonly tokensPerSecond?: number | undefined
  readonly autoStart?: boolean | undefined
  readonly showSkip?: boolean | undefined
  readonly label?: string | undefined
  readonly onDone?: (() => M | undefined) | undefined
  readonly className?: string | undefined
}

/** Text typed out token by token, with a caret and a Skip button that turns into Replay. */
export const StreamingText = <M>(h: Html.H<M>, options: StreamingTextOptions<M>) => {
  const {
    key,
    text,
    tokensPerSecond = 18,
    autoStart = true,
    showSkip = true,
    label = "Streamed response",
    className = ""
  } = options
  const uid = h.id("streaming-text", key)
  const reduced = reducedMotion()

  return StreamingTextState(h, {
    key,
    props: { uid, text, tokensPerSecond, autoStart },
    onEmit: { Done: () => options.onDone?.() },
    view: (s: any) => {
      const { visible, status } = s
      const done = status === "done"
      const blink = !reduced && (status === "idle" || status === "paused")

      const small = (name: string, opacity: number) => ({
        style: freeze(uid, name, () => ({ opacity: String(opacity) })),
        mount: motion({
          initial: false,
          animate: { opacity },
          transition: reduced ? { duration: 0 } : CROSSFADE
        })
      })
      const skip = small("skip", done ? 0 : 1)
      const replay = small("replay", done ? 1 : 0)

      const caret = h.span
        .key("caret")
        .attr("aria-hidden", "true")
        .attr("class", "relative inline-block h-[1.1em] w-0 align-[-0.22em]")
        .children(
          h.span
            .key("bar")
            .attr("class", "absolute inset-y-0 left-px block w-[0.125rem] bg-primary")
            .style(freeze(uid, "caret", () => ({ opacity: blink ? "0" : done ? "0" : "1" })))
            .onMount(Caret({ blink, done }))
        )

      return s.ticker(
        h.div
          .attrs({ role: "group", "aria-label": label, "aria-busy": String(status === "streaming") as "true" | "false" })
          .attr("class", cn("text-[0.8438rem] leading-relaxed text-foreground", className))
      )
        .children(
          s.retext(
            h.p
              .key("body")
              .attr("aria-hidden", "true")
              .attr("class", "relative whitespace-pre-line")
          )
            .children(
              h.span.key("ghost").attr("class", "invisible").children(text),
              h.span.key("live").attr("class", "absolute inset-0 whitespace-pre-line").children(visible, caret)
            ),
          h.span.key("status").attrs({ role: "status", "aria-live": "polite" }).attr("class", "sr-only").children(done ? text : ""),
          showSkip
            ? h.div
              .key("skip")
              .attr("class", "mt-2.5 flex justify-end")
              .children(
                s.press(
                  h.button
                    .attrs({
                      type: "button",
                      "aria-label": done ? `Replay ${label}` : "Skip to the end"
                    })
                    .attr(
                      "class",
                      "inline-grid h-7 place-items-center rounded-md border border-border px-2.5 text-[0.7188rem] font-medium text-muted-foreground transition-colors duration-fast hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                    )
                ).children(
                  h.span
                    .key("skip")
                    .attr("aria-hidden", "true")
                    .attr("class", "col-start-1 row-start-1")
                    .style(skip.style)
                    .onMount(skip.mount)
                    .children("Skip"),
                  h.span
                    .key("replay")
                    .attr("aria-hidden", "true")
                    .attr("class", "col-start-1 row-start-1")
                    .style(replay.style)
                    .onMount(replay.mount)
                    .children("Replay")
                )
              )
            : ""
        )
    }
  } as any)
}
