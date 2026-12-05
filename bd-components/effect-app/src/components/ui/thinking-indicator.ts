import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { motion, Presence, presence } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, rawSvg, shape } from "./_ai-shared.ts"

// ThinkingIndicator: animated status indicator with a morphing SVG and
// rotating word labels. Ported from fluid-functionalism (mickadesign).
//
// Usage:
//   ThinkingIndicator(h, { key: "a" })
//   ThinkingIndicator(h, { key: "b", words: ["Searching", "Reading", "Writing"] })
//
// The shape morphs circle, infinity, circle, infinity, circle over 6 s, ease
// in and out, looping. Every `intervalMs` the word slides up out of the
// label (and fades) as the next one rises in from below; the first word
// shows without an entrance (`<AnimatePresence initial={false}>`).

const circleA =
  "M 12 8 C 14.21 8 16 9.79 16 12 C 16 14.21 14.21 16 12 16 C 9.79 16 8 14.21 8 12 C 8 9.79 9.79 8 12 8 Z"
const infinity =
  "M 12 12 C 14 8.5 19 8.5 19 12 C 19 15.5 14 15.5 12 12 C 10 8.5 5 8.5 5 12 C 5 15.5 10 15.5 12 12 Z"
const circleB =
  "M 12 16 C 14.21 16 16 14.21 16 12 C 16 9.79 14.21 8 12 8 C 9.79 8 8 9.79 8 12 C 8 14.21 9.79 16 12 16 Z"

const DEFAULT_WORDS = ["Thinking", "Planning", "Refining", "Generating"]
const EASE = [0.4, 0, 0.2, 1] as const

const IndicatorMessage = UiSchema.TaggedEnum({
  Ticked: {},
  Gone: { id: Schema.Number }
})

// `setInterval(() => setIndex((i) => (i + 1) % words.length), intervalMs)`,
// restarted when the number of words or the interval changes.
const Rotate = behavior(
  "ThinkingIndicatorRotate",
  { count: Schema.Number, intervalMs: Schema.Number },
  ({ args, send }) => {
    const id = setInterval(() => send(IndicatorMessage.Ticked() as never), args.intervalMs)
    return () => clearInterval(id)
  }
)

export const ThinkingIndicatorComponent = Html.component({
  name: "ThinkingIndicator",
  props: Schema.Struct({
    uid: Schema.String,
    words: Schema.Array(Schema.String),
    intervalMs: Schema.Number,
    className: Schema.optional(Schema.String)
  }),
  // `ticks` counts the changes of word; `leaving` holds the words that are
  // still animating out.
  model: Schema.Struct({ ticks: Schema.Number, leaving: Schema.Array(Schema.Number) }),
  message: IndicatorMessage
}).make({
  init: () => ({ ticks: 0, leaving: [] }),
  update: {
    Ticked: ($) => $.evolve({ ticks: $.model.ticks + 1, leaving: [...$.model.leaving, $.model.ticks] }),
    Gone: ($, { id }) => $.evolve({ leaving: $.model.leaving.filter((item) => item !== id) })
  },
  view: (h, model) => {
    const { uid, words, intervalMs, className } = h.props
    const widest = words.reduce((a, b) => (a.length >= b.length ? a : b), "")
    const wordAt = (n: number) => words[n % words.length]!
    const entries = [...model.leaving.map((n) => ({ n, present: false })), { n: model.ticks, present: true }]
    return h.div
      .attr("role", "status")
      .attr("class", cn("inline-flex items-center gap-2 px-3 py-2 text-muted-foreground", className))
      .onMount(Rotate({ count: words.length, intervalMs }))
      .children(
        rawSvg(
          h,
          {
            "aria-hidden": "true",
            width: "20",
            height: "20",
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "1.5",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            class: "shrink-0"
          },
          shape(h, "path", { d: circleA }).onMount(
            motion({
              initial: { d: circleA } as never,
              animate: { d: [circleA, infinity, circleB, infinity, circleA] } as never,
              transition: { duration: 6, ease: "easeInOut", repeat: Infinity, times: [0, 0.25, 0.5, 0.75, 1] }
            })
          )
        ),
        h.span.attr("class", "inline-grid overflow-hidden text-[0.8125rem] font-medium").children(
          h.span.attr("aria-hidden", "true").attr("class", "invisible col-start-1 row-start-1").children(widest),
          entries.map(({ n, present }) =>
            Presence(h as any, {
              key: `${uid}-word-${n}`,
              props: presence({
                present,
                initial: { y: "80%", opacity: 0 },
                animate: { y: 0, opacity: 1 },
                transition: { duration: 0.24, ease: EASE },
                exit: { y: "-80%", opacity: 0, transition: { duration: 0.16, ease: EASE } },
                initialOnMount: n !== 0
              }),
              view: (p: any) =>
                p
                  .element(h.span.attr("class", "col-start-1 row-start-1 text-foreground"))
                  ?.children(wordAt(n)),
              onEmit: { ExitComplete: () => IndicatorMessage.Gone({ id: n }) }
            })
          ) as any
        )
      )
  }
})

export interface ThinkingIndicatorOptions {
  /** Tells two indicators in one view apart. */
  readonly key?: string | undefined
  readonly words?: ReadonlyArray<string> | undefined
  readonly intervalMs?: number | undefined
  readonly className?: string | undefined
}

const ThinkingIndicator = <M>(h: Html.H<M>, options: ThinkingIndicatorOptions = {}) =>
  ThinkingIndicatorComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      uid: h.id("thinking-indicator", options.key),
      words: options.words ?? DEFAULT_WORDS,
      intervalMs: options.intervalMs ?? 4000,
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

export { ThinkingIndicator }
