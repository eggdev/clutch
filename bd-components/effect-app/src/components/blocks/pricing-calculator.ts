import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Check, Icon, Minus, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  BillingToggle,
  count,
  money,
  type Plan,
  type PlanId,
  plans,
  plural,
  seatCents,
  StopSlider
} from "./_pricing"

// Pricing Calculator: slide to a team size and a billing period to see each
// plan's price and the one that fits. A plan too small for the team offers
// "Use N seats"; the others can be chosen.

/** Team sizes the slider steps through. */
export const seatStops = [1, 2, 3, 5, 8, 12, 18, 25, 40, 60, 100] as const

/** Tick labels under the slider, as stop indexes. */
const ticks: ReadonlyArray<number> = [0, 2, 5, 7, 10]

interface PlanCopy {
  readonly tagline: string
  readonly features: ReadonlyArray<string>
  /** Extra features that appear from a team size. */
  readonly more: ReadonlyArray<{ readonly from: number; readonly text: string }>
}

const copy: Record<PlanId, PlanCopy> = {
  solo: {
    tagline: "One room, a few practitioners",
    features: ["Online booking page", "Text and email reminders", "One room calendar"],
    more: []
  },
  practice: {
    tagline: "A busy clinic with a front desk",
    features: ["Everything in Solo", "Up to 8 room calendars", "Front desk check-in"],
    more: [
      { from: 8, text: "Shared waiting list across rooms" },
      { from: 18, text: "Rota planning for part-time staff" }
    ]
  },
  group: {
    tagline: "Several clinics under one roof",
    features: ["Everything in Practice", "Unlimited rooms and clinics", "Reports across every clinic"],
    more: [
      { from: 25, text: "Single sign-on for staff" },
      { from: 40, text: "A named account manager" }
    ]
  }
}

const Message = UiSchema.TaggedEnum({
  ChangedSeats: { index: Schema.Number },
  ChangedPeriod: { yearly: Schema.Boolean },
  ChosePlan: { plan: Schema.String },
  UsedSeats: { seats: Schema.Number }
})

const fits = (plan: Plan, seats: number) => seats <= plan.cap
const recommended = (seats: number) => plans.find((p) => fits(p, seats))!

export const PricingCalculator = Html.component({
  name: "PricingCalculator",
  model: Schema.Struct({
    index: Schema.Number,
    yearly: Schema.Boolean,
    picked: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ index: 5, yearly: true, picked: null }),
  update: {
    ChangedSeats: ($, { index }) =>
      $.evolve({ index: Math.min(seatStops.length - 1, Math.max(0, index)) }),
    ChangedPeriod: ($, { yearly }) => $.evolve({ yearly }),
    ChosePlan: ($, { plan }) => $.evolve({ picked: plan }),
    UsedSeats: ($, { seats }) => {
      // The largest stop that is not past the plan's cap.
      let index = 0
      seatStops.forEach((s, i) => {
        if (s <= seats) index = i
      })
      return $.evolve({ index })
    }
  },
  view: (h, model) => {
    const seats = seatStops[model.index]!
    const rec = recommended(seats)
    const pickedPlan = plans.find((p) => p.id === model.picked)
    const chosen = pickedPlan !== undefined && fits(pickedPlan, seats) ? pickedPlan : rec
    const pos = (i: number) => (i / (seatStops.length - 1)) * 100
    const chosenCents = seatCents(chosen, model.yearly) * seats

    return h.section
      .class("w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "pricing-calculator-title")
      .children(
        h.div.class("flex flex-col gap-6 p-8").children(
          h.header.class("flex flex-col gap-1").children(
            h.h2.attr("id", "pricing-calculator-title").class("text-xl font-semibold tracking-tight")
              .children("Pay for the practitioners you have"),
            h.p.class("text-sm text-muted-foreground").children(
              "Every plan includes the booking page, reminders and patient records. Front desk staff are free."
            )
          ),
          h.div.class("grid grid-cols-[1fr_auto] items-end gap-x-8 gap-y-4").children(
            h.div.class("flex items-end gap-3").children(
              Button(h, { variant: "outline", size: "icon" })
                .class("mb-6 shrink-0")
                .attr("aria-label", "Fewer practitioners")
                .attr("disabled", model.index === 0 ? "" : undefined)
                .on("click", Message.ChangedSeats({ index: model.index - 1 }))
                .children(Icon(h, Minus, { className: "size-4" })),
              h.div.class("min-w-0 flex-1 px-3 -mx-3").children(
                h.div.class("flex flex-col gap-3 text-sm").children(
                  h.div.class("flex items-baseline justify-between gap-4").children(
                    h.span.class("font-medium").children("Practitioners on your team"),
                    h.span.class("tabular-nums text-muted-foreground").children(plural(seats, "practitioner", "practitioners"))
                  ),
                  StopSlider(h, {
                    key: "pricing-calculator-seats",
                    label: "Practitioners on your team",
                    index: model.index,
                    max: seatStops.length - 1,
                    onIndex: (index) => Message.ChangedSeats({ index })
                  })
                ),
                h.div
                  .class("relative mt-1 h-4 text-xs tabular-nums text-muted-foreground")
                  .attr("aria-hidden", "true")
                  .children(
                    ...ticks.map((i) =>
                      h.span
                        .key(`tick-${i}`)
                        .class(
                          cn(
                            "absolute top-0 whitespace-nowrap",
                            i === 0 ? "" : i === seatStops.length - 1 ? "-translate-x-full" : "-translate-x-1/2"
                          )
                        )
                        .attr("style", `left:${pos(i)}%`)
                        .children(String(seatStops[i]))
                    )
                  )
              ),
              Button(h, { variant: "outline", size: "icon" })
                .class("mb-6 shrink-0")
                .attr("aria-label", "More practitioners")
                .attr("disabled", model.index === seatStops.length - 1 ? "" : undefined)
                .on("click", Message.ChangedSeats({ index: model.index + 1 }))
                .children(Icon(h, Plus, { className: "size-4" }))
            ),
            BillingToggle(h, {
              key: "pricing-calculator-period",
              yearly: model.yearly,
              onChange: (yearly) => Message.ChangedPeriod({ yearly }),
              className: "mb-6 self-end"
            })
          ),
          h.p
            .class("sr-only")
            .attr("aria-live", "polite")
            .children(`${chosen.name} for ${plural(seats, "practitioner", "practitioners")}: ${money(chosenCents)} a month.`),
          h.div.class("grid grid-cols-3 gap-4").children(
            ...plans.map((plan) => {
              const c = copy[plan.id]
              const fit = fits(plan, seats)
              const isChosen = chosen.id === plan.id
              const perSeat = seatCents(plan, model.yearly)
              const total = perSeat * seats
              const features = [...c.features, ...c.more.filter((m) => seats >= m.from).map((m) => m.text)]
              return h.article
                .key(plan.id)
                .class(
                  cn(
                    "relative flex flex-col gap-4 rounded-xl border border-border p-5",
                    isChosen ? "border-blue-400 text-foreground ring-1 ring-blue-400" : fit ? "" : "text-muted-foreground"
                  )
                )
                .children(
                  h.div.class("flex items-start justify-between gap-3").children(
                    h.div.class("min-w-0").children(
                      h.h3.class("text-base font-semibold text-foreground").children(plan.name),
                      h.p.class("text-sm text-muted-foreground").children(c.tagline)
                    ),
                    plan.id === rec.id
                      ? Badge(h, { className: "shrink-0 border-0 bg-blue-500/20 text-blue-300" }).children("Recommended")
                      : null
                  ),
                  h.div.children(
                    h.p.class("flex items-baseline gap-1.5").children(
                      h.span.class("text-3xl font-semibold tabular-nums tracking-tight text-foreground")
                        .children(money(perSeat, true)),
                      h.span.class("text-sm text-muted-foreground").children("per seat a month")
                    ),
                    h.div.class("mt-1 min-h-10 text-sm").children(
                      fit
                        ? h.div.children(
                            h.p.class("font-medium text-foreground")
                              .children(`${money(total)} a month for ${plural(seats, "seat", "seats")}`),
                            h.p.class("text-muted-foreground")
                              .children(model.yearly ? `Billed ${money(total * 12)} a year` : "Billed every month")
                          )
                        : h.p.class("text-muted-foreground").children(`Holds up to ${count(plan.cap)} practitioners.`)
                    )
                  ),
                  fit
                    ? isChosen
                      ? Button(h, { variant: "default" })
                          .class("w-full")
                          .attr("aria-pressed", "true")
                          .children(Icon(h, Check, { className: "size-4" }), `${plan.name} chosen`)
                      : Button(h, { variant: "outline" })
                          .class("w-full")
                          .attr("aria-pressed", "false")
                          .on("click", Message.ChosePlan({ plan: plan.id }))
                          .children(`Choose ${plan.name}`)
                    : Button(h, { variant: "secondary" })
                        .class("w-full border-0 text-muted-foreground")
                        .on("click", Message.UsedSeats({ seats: plan.cap }))
                        .children(`Use ${count(plan.cap)} seats`),
                  h.ul.class("flex flex-col text-sm").attr("aria-label", `${plan.name} includes`).children(
                    ...features.map((f) =>
                      h.li.key(f).children(
                        h.span.class("flex items-start gap-2 py-1").children(
                          Icon(h, Check, {
                            className: cn("mt-0.5 size-4 shrink-0", "text-muted-foreground")
                          }),
                          f
                        )
                      )
                    )
                  )
                )
            })
          )
        )
      )
  }
})
