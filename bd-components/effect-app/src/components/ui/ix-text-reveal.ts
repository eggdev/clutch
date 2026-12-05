import { inView } from "motion"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, freeze } from "./_motion-small.ts"

// TextReveal: staggered word or character blur-up reveal that starts when the text scrolls into view. Restyled onto the
// catalog's semantic tokens so every design system themes it.

const EASE = [0.23, 1, 0.32, 1] as const
const DURATION = 0.6

const HIDDEN = { opacity: 0, y: 10, filter: "blur(8px)" } as const
const SHOWN = { opacity: 1, y: 0, filter: "blur(0px)" } as const

export type TextRevealSplit = "word" | "character"

export type TextRevealUnit = {
  key: string
  text: string
  index: number
}

export type TextRevealGroup = {
  key: string
  units: Array<TextRevealUnit>
}

export type UseTextRevealOptions = {
  text: string
  by?: TextRevealSplit
  stagger?: number
  maxDuration?: number
  startOnView?: boolean
  play?: boolean
  once?: boolean
  amount?: number
}

/**
 * `useTextReveal`, the pure part: the words (or characters) to reveal and the
 * gap between them. Whether the text is in view is the `TextReveal`
 * component's state.
 */
export function textRevealGroups({
  text,
  by = "word",
  stagger = 0.055,
  maxDuration = 1.6
}: Pick<UseTextRevealOptions, "text" | "by" | "stagger" | "maxDuration">) {
  const words = text.trim().length ? text.trim().split(/\s+/) : []

  let index = 0
  const groups: Array<TextRevealGroup> = words.map((word, w) => {
    if (by === "character") {
      return {
        key: `w${w}`,
        units: Array.from(word).map((char, c) => ({
          key: `w${w}c${c}`,
          text: char,
          index: index++
        }))
      }
    }
    return {
      key: `w${w}`,
      units: [{ key: `w${w}`, text: word, index: index++ }]
    }
  })

  const total = index
  const span = Math.max(0, maxDuration - DURATION)
  const step = total > 1 ? Math.min(stagger, span / (total - 1)) : 0
  return { groups, count: total, step, duration: total > 1 ? (total - 1) * step + DURATION : DURATION }
}

const RevealMessage = UiSchema.TaggedEnum({
  Seen: {},
  Left: {}
})

/** `useInView(ref, { once, amount })`. */
const Watch = behavior(
  "IxTextRevealWatch",
  { once: Schema.Boolean, amount: Schema.Number },
  ({ node, args, send }) => {
    const stop = inView(
      node,
      () => {
        send(RevealMessage.Seen() as never)
        return args.once ? undefined : () => send(RevealMessage.Left() as never)
      },
      { amount: args.amount }
    )
    return () => stop()
  }
)

const RevealState = Html.component({
  name: "IxTextReveal",
  props: Schema.Struct({
    uid: Schema.String,
    text: Schema.String,
    by: Schema.Literals(["word", "character"]),
    stagger: Schema.Number,
    maxDuration: Schema.Number,
    startOnView: Schema.Boolean,
    play: Schema.Boolean,
    once: Schema.Boolean,
    amount: Schema.Number,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ inView: Schema.Boolean }),
  message: RevealMessage
}).make({
  init: () => ({ inView: false }),
  update: {
    Seen: ($) => ($.model.inView ? $.model : $.evolve({ inView: true })),
    Left: ($) => ($.model.inView ? $.evolve({ inView: false }) : $.model)
  },
  view: (h, model) => {
    const { uid, text, by, stagger, maxDuration, startOnView, play, once, amount, className } = h.props
    const reduced = reducedMotion()
    const { groups, step } = textRevealGroups({ text, by, stagger, maxDuration })
    const started = play && (!startOnView || model.inView)

    return h.span
      .attr("class", cn("text-foreground", className))
      .onMount(Watch({ once, amount }))
      .children(
        h.span.key("sr").attr("class", "sr-only").children(text),
        h.span
          .key("visual")
          .attr("aria-hidden", "true")
          .children(
            groups.flatMap((group, g) => [
              ...(g > 0 ? [" "] : []),
              h.span
                .key(`${uid}-${group.key}`)
                .attr("class", "inline-block whitespace-nowrap align-baseline")
                .children(
                  group.units.map((unit) => {
                    const o = {
                      initial: reduced ? (false as const) : HIDDEN,
                      animate: started ? SHOWN : HIDDEN,
                      transition: reduced
                        ? { duration: 0 }
                        : { duration: DURATION, ease: EASE, delay: started ? unit.index * step : 0 }
                    }
                    return h.span
                      .key(`${uid}-${unit.key}`)
                      .attr("class", "inline-block align-baseline")
                      .style(freeze(uid, unit.key, () => firstStyle(o)))
                      .onMount(motion(o))
                      .children(unit.text)
                  })
                )
            ])
          )
      )
  }
})

export interface TextRevealOptions extends Omit<UseTextRevealOptions, "text"> {
  /** Tells two instances in one view apart. */
  readonly key: string
  readonly text: string
  readonly className?: string | undefined
}

/** Staggered blur-up reveal of words or characters, started when the text scrolls into view. */
export const TextReveal = <M>(h: Html.H<M>, options: TextRevealOptions) =>
  RevealState(h, {
    key: options.key,
    props: {
      uid: h.id("text-reveal", options.key),
      text: options.text,
      by: options.by ?? "word",
      stagger: options.stagger ?? 0.055,
      maxDuration: options.maxDuration ?? 1.6,
      startOnView: options.startOnView ?? true,
      play: options.play ?? true,
      once: options.once ?? true,
      amount: options.amount ?? 0.35,
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })
