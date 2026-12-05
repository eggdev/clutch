import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { freeze } from "./_motion-small.ts"
import { Timer } from "./_motion-small-b.ts"

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const INSTANT = { duration: 0 } as const

const COMMON = /^(?:password|passw0rd|qwerty|letmein|welcome|admin|iloveyou|monkey|dragon|abc123|111111|123123|123456)/i
const RUN = /(.)\1{3,}/
const RUN_UP = /(?:0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|defg|qwer|wert|erty|asdf)/i
const SYMBOL = /[!-/:-@[-`{-~]/

export type PasswordRule = {
  id: string
  label: string
  test: (value: string) => boolean
}

export type EvaluatedRule = PasswordRule & { met: boolean }

export type UsePasswordStrengthOptions = {
  rules?: ReadonlyArray<PasswordRule>
  labels?: ReadonlyArray<string>
}

export type PasswordStrengthState = {
  score: number
  max: number
  label: string
  rules: Array<EvaluatedRule>
  guessable: boolean
  /** The announcement for this value, before it settles. */
  announcement: string
}

export const defaultPasswordRules: ReadonlyArray<PasswordRule> = [
  { id: "length", label: "12 characters or more", test: (v) => v.length >= 12 },
  {
    id: "case",
    label: "Upper and lower case",
    test: (v) => /[a-z]/.test(v) && /[A-Z]/.test(v)
  },
  { id: "digit", label: "A number", test: (v) => /\d/.test(v) },
  { id: "symbol", label: "A symbol", test: (v) => SYMBOL.test(v) }
]

const defaultLabels = ["Empty", "Weak", "Fair", "Good", "Strong"] as const

/**
 * `usePasswordStrength`, the pure part: scores a value against the rules.
 * The hook's delayed announcement is the `PasswordStrength` component's own
 * timer (`announceDelay`), because a delay needs state.
 */
export function evaluatePasswordStrength(
  value: string,
  { rules = defaultPasswordRules, labels = defaultLabels }: UsePasswordStrengthOptions = {}
): PasswordStrengthState {
  const evaluated = rules.map((rule) => ({ ...rule, met: rule.test(value) }))
  const passed = evaluated.reduce((n, r) => n + (r.met ? 1 : 0), 0)
  const guessable = value.length > 0 && (COMMON.test(value) || RUN.test(value) || RUN_UP.test(value))

  const score = value.length === 0 ? 0 : guessable ? 1 : Math.min(rules.length, Math.max(1, passed))

  const label = labels[Math.min(score, labels.length - 1)] ?? ""
  const unmet = evaluated.filter((r) => !r.met)

  const announcement = value.length === 0
    ? ""
    : [
      `Password strength ${label.toLowerCase()}.`,
      guessable ? "This is a commonly guessed pattern." : "",
      unmet.length === 0 ? "All requirements met." : `Still needed: ${unmet.map((r) => r.label.toLowerCase()).join(", ")}.`
    ]
      .filter(Boolean)
      .join(" ")

  return { score, max: rules.length, label, rules: evaluated, guessable, announcement }
}

const TONES = {
  none: { bar: "bg-muted-foreground/40", text: "text-muted-foreground" },
  danger: { bar: "bg-destructive", text: "text-destructive" },
  caution: {
    bar: "bg-[var(--warning,oklch(0.72_0.15_65))]",
    text: "text-[var(--warning,oklch(0.72_0.15_65))]"
  },
  safe: {
    bar: "bg-[var(--success,oklch(0.63_0.15_155))]",
    text: "text-[var(--success,oklch(0.63_0.15_155))]"
  }
} as const

function toneFor(score: number, max: number) {
  if (score === 0) return TONES.none
  const ratio = score / max
  if (ratio <= 0.34) return TONES.danger
  if (ratio <= 0.67) return TONES.caution
  return TONES.safe
}

// -----------------------------------------------------------------------------
// The polite announcement: the text, `announceDelay` ms after it stops changing
// -----------------------------------------------------------------------------

const AnnounceMessage = UiSchema.TaggedEnum({ Settled: { token: Schema.String } })

const Announce = Html.component({
  name: "IxPasswordAnnounce",
  props: Schema.Struct({ announcement: Schema.String, delay: Schema.Number }),
  model: Schema.Struct({ settled: Schema.String }),
  message: AnnounceMessage
}).make({
  init: () => ({ settled: "" }),
  update: {
    Settled: ($, { token }) => ($.model.settled === token ? $.model : $.evolve({ settled: token }))
  },
  view: (h, model) => {
    const { announcement, delay } = h.props
    return h.p
      .attr("aria-live", "polite")
      .class("sr-only")
      .onMount(
        Timer({ token: announcement, ms: announcement === "" ? 0 : delay }).pipe(
          Mount.map((tick) => AnnounceMessage.Settled({ token: tick.token }))
        )
      )
      .children(announcement === "" ? "" : model.settled)
  }
})

export interface PasswordStrengthOptions {
  /** Tells two meters in one view apart. */
  readonly key: string
  readonly value: string
  readonly rules?: ReadonlyArray<PasswordRule> | undefined
  readonly labels?: ReadonlyArray<string> | undefined
  readonly announceDelay?: number | undefined
  readonly showRules?: boolean | undefined
  readonly className?: string | undefined
}

export const PasswordStrength = <M>(h: Html.H<M>, options: PasswordStrengthOptions) => {
  const {
    key,
    value,
    rules = defaultPasswordRules,
    labels = defaultLabels,
    announceDelay = 700,
    showRules = true,
    className = ""
  } = options
  const uid = h.id("password-strength", key)
  const { score, max, label, rules: evaluated, guessable, announcement } = evaluatePasswordStrength(value, {
    rules,
    labels
  })
  const reduced = reducedMotion()
  const tone = toneFor(score, max)
  const activeLabel = Math.min(score, labels.length - 1)

  const motionOf = (name: string, o: Parameters<typeof motion>[0]) => ({
    style: freeze(uid, name, () => firstStyle(o)),
    mount: motion(o)
  })

  return h.div.attr("class", cn("w-full", className)).children(
    h.div
      .attrs({
        role: "meter",
        "aria-label": "Password strength",
        "aria-valuemin": "0",
        "aria-valuemax": String(max),
        "aria-valuenow": String(score),
        "aria-valuetext": label,
        class: "grid gap-1.5"
      })
      .style({ gridTemplateColumns: `repeat(${max}, minmax(0, 1fr))` })
      .children(
        Array.from({ length: max }, (_, i) => {
          const o = {
            initial: false as const,
            animate: { scaleX: i < score ? 1 : 0 },
            transition: reduced ? INSTANT : { ...CELL, delay: i < score ? i * 0.03 : 0 }
          }
          const m = motionOf(`bar-${i}`, o)
          return h.div
            .key(`${uid}-cell-${i}`)
            .attr("class", "relative h-1.5 overflow-hidden rounded-[0.125rem] bg-muted")
            .children(
              h.span
                .key("fill")
                .attr(
                  "class",
                  `absolute inset-0 origin-left rounded-[0.125rem] transition-colors duration-base ${tone.bar}`
                )
                .style(m.style)
                .onMount(m.mount)
            )
        })
      ),
    h.div.attr("class", "mt-2 flex h-5 items-center justify-between gap-3").children(
      h.span.attr("class", "inline-grid text-[0.7813rem] font-medium leading-5").children(
        labels.map((text, i) => {
          const m = motionOf(`label-${i}`, {
            initial: false as const,
            animate: { opacity: i === activeLabel ? 1 : 0 },
            transition: reduced ? INSTANT : CROSSFADE
          })
          return h.span
            .key(`${uid}-label-${text}`)
            .attr("aria-hidden", "true")
            .attr("class", `col-start-1 row-start-1 whitespace-nowrap transition-colors duration-base ${tone.text}`)
            .style(m.style)
            .onMount(m.mount)
            .children(text)
        })
      ),
      (() => {
        const m = motionOf("guess", {
          initial: false as const,
          animate: { opacity: guessable ? 1 : 0 },
          transition: reduced ? INSTANT : CROSSFADE
        })
        return h.span
          .key("guess")
          .attr("aria-hidden", "true")
          .attr("class", "whitespace-nowrap text-[0.7188rem] leading-5 text-[var(--warning,oklch(0.72_0.15_65))]")
          .style(m.style)
          .onMount(m.mount)
          .children("Commonly guessed")
      })()
    ),
    showRules
      ? h.ul.attr("class", "mt-3 grid gap-1.5").children(
        evaluated.map((rule) => {
          const wash = motionOf(`wash-${rule.id}`, {
            initial: false as const,
            animate: { opacity: rule.met ? 1 : 0 },
            transition: reduced ? INSTANT : CROSSFADE
          })
          const tick = motionOf(`tick-${rule.id}`, {
            initial: false as const,
            animate: { opacity: rule.met ? 1 : 0, scale: rule.met ? 1 : 0.6 },
            transition: reduced ? INSTANT : CELL
          })
          return h.li.key(`${uid}-rule-${rule.id}`).attr("class", "flex items-center gap-2").children(
            h.span
              .attr(
                "class",
                "relative grid size-[0.875rem] shrink-0 place-items-center rounded-sm border border-border text-primary-foreground"
              )
              .children(
                h.span
                  .key("wash")
                  .attr("class", "absolute inset-0 rounded-sm bg-[var(--success,oklch(0.63_0.15_155))]")
                  .style(wash.style)
                  .onMount(wash.mount),
                h.svg
                  .key("tick")
                  .attrs({ viewBox: "0 0 12 12", fill: "none", "aria-hidden": "true", class: "relative size-[0.5625rem]" })
                  .style(tick.style)
                  .onMount(tick.mount)
                  .children(
                    h.path.attrs({
                      d: "M2 6.2 4.7 8.9 10 3.3",
                      stroke: "currentColor",
                      "stroke-width": "1.9",
                      "stroke-linecap": "round",
                      "stroke-linejoin": "round"
                    })
                  )
              ),
            h.span
              .attr(
                "class",
                `text-[0.7813rem] leading-5 transition-colors duration-base ${
                  rule.met ? "text-foreground" : "text-muted-foreground"
                }`
              )
              .children(rule.label),
            h.span.attr("class", "sr-only").children(rule.met ? "met" : "not met")
          )
        })
      )
      : "",
    Announce(h, {
      key: `${uid}-announce`,
      props: { announcement, delay: announceDelay }
    })
  )
}
