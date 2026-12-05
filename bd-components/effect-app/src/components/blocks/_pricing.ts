import type { Html } from "effect/ui/html"

import { Slider } from "@/components/ui/slider"
import { ToggleGroup } from "@/components/ui/toggle-group"

// Private helpers shared by the pricing-calculator and usage-pricing blocks.

export type PlanId = "solo" | "practice" | "group"

export interface Plan {
  readonly id: PlanId
  readonly name: string
  /** Most practitioners the plan holds, `Infinity` for no limit. */
  readonly cap: number
  /** List price per seat per month, in cents. */
  readonly monthlyCents: number
}

export const plans: ReadonlyArray<Plan> = [
  { id: "solo", name: "Solo", cap: 3, monthlyCents: 1400 },
  { id: "practice", name: "Practice", cap: 25, monthlyCents: 2400 },
  { id: "group", name: "Group", cap: Infinity, monthlyCents: 3800 }
]

export const YEARLY_DISCOUNT = 0.2

/** Cents per seat a month for the billing period. */
export const seatCents = (plan: Plan, yearly: boolean) =>
  yearly ? Math.round(plan.monthlyCents * (1 - YEARLY_DISCOUNT)) : plan.monthlyCents

export const money = (cents: number, trim = false) => {
  const whole = trim && cents % 100 === 0
  return `$${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2
  })}`
}

export const count = (n: number) => n.toLocaleString("en-US")

export const plural = (n: number, one: string, many: string) => `${count(n)} ${n === 1 ? one : many}`

/** Billing period switch: Monthly / Yearly with a "Save 20%" note. */
export const BillingToggle = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly yearly: boolean
    readonly onChange: (yearly: boolean) => M
    readonly className?: string
  }
) =>
  ToggleGroup(h, {
    key: options.key,
    type: "single",
    value: options.yearly ? "yearly" : "monthly",
    onValueChange: (next) => (next === "" ? undefined : options.onChange(next === "yearly")),
    className: `rounded-full border-0 bg-transparent [&_button>div]:rounded-full ${options.className ?? ""}`,
    attrs: { "aria-label": "Billing period" },
    view: (g) =>
      g.root().children(
        g.item("monthly", { className: "rounded-full px-4 py-2" }).children("Monthly"),
        g.item("yearly", { className: "rounded-full px-4 py-2" }).children(
          h.span.class("inline-flex items-center gap-1.5").children(
            "Yearly",
            h.span.class("text-xs font-medium text-emerald-400").children("Save 20%")
          )
        )
      )
  })

/**
 * Classes that turn the design system's `Slider` into the showcase's slider:
 * a thin track and a thin tick for the thumb. Pass as `className` to `Slider`.
 */
export const TICK_SLIDER_CLASS =
  "h-6 [&>span:first-child]:h-1.5 [&>span:first-child]:bg-muted-foreground/25 [&_[role=slider]]:h-3 [&_[role=slider]]:w-0.5 [&_[role=slider]]:rounded-none [&_[role=slider]]:border-0 [&_[role=slider]]:bg-background [&_[role=slider]]:ring-0"

/** Focus ring for a `Slider` drawn with `TICK_SLIDER_CLASS`; wrap the slider in a div with it. */
export const TICK_SLIDER_RING = "rounded-full ring-ring ring-offset-4 ring-offset-card has-[:focus-visible]:ring-2"

/**
 * A discrete slider over `stops`: the slider's value is the stop's index, so
 * the steps can be uneven. The thumb is a thin tick on the track.
 */
export const StopSlider = <M>(
  h: Html.H<M>,
  options: {
    readonly key: string
    readonly label: string
    readonly index: number
    readonly max: number
    readonly onIndex: (index: number) => M
  }
) =>
  h.div
    .class(TICK_SLIDER_RING)
    .children(
      Slider(h, {
        key: options.key,
        value: [options.index],
        min: 0,
        max: options.max,
        step: 1,
        onValueChange: (v) => (v[0] === undefined ? undefined : options.onIndex(v[0])),
        className: TICK_SLIDER_CLASS,
        attrs: { "aria-label": options.label }
      })
    )
