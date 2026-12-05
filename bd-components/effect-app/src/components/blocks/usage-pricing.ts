import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { ChevronRight, Icon } from "@/lib/icons"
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
  StopSlider,
  YEARLY_DISCOUNT
} from "./_pricing"

// Usage Pricing (plan finder): set the team size and the booking volume, get
// the cheapest plan that holds the team and a line by line estimate.

export const maxPractitioners = 60

/** Monthly booking volumes the second slider steps through. */
export const bookingStops = [250, 500, 1000, 2000, 3500, 5000, 7500, 10000, 15000, 20000, 30000, 50000, 75000] as const

/** Price of a booking above the plan's allowance, in cents. */
const EXTRA_BOOKING_CENTS = 3

interface PlanSpec {
  readonly bookings: number
  readonly rooms: string
  readonly reminders: string
  readonly frontDesk: boolean
  readonly reports: boolean
}

const specs: Record<PlanId, PlanSpec> = {
  solo: { bookings: 1000, rooms: "1", reminders: "Text and email", frontDesk: false, reports: false },
  practice: { bookings: 10000, rooms: "8", reminders: "Text and email", frontDesk: true, reports: false },
  group: { bookings: 50000, rooms: "No limit", reminders: "Text, email and voice", frontDesk: true, reports: true }
}

const segmentClass = ["bg-emerald-400", "bg-blue-400", "bg-primary"] as const

const extraBookings = (plan: Plan, bookings: number) => Math.max(0, bookings - specs[plan.id].bookings)

export interface Quote {
  readonly plan: Plan
  readonly seats: number
  readonly seatsCents: number
  readonly discountCents: number
  readonly extra: number
  readonly extraCents: number
  readonly totalCents: number
}

/** The cheapest plan that holds `seats`, with its line items. Ties go to the smaller plan. */
export const quote = (seats: number, bookings: number, yearly: boolean): Quote => {
  const quotes = plans
    .filter((p) => seats <= p.cap)
    .map((plan) => {
      const extra = extraBookings(plan, bookings)
      const listSeats = plan.monthlyCents * seats
      const seatsCents = listSeats
      const discountCents = yearly ? Math.round(listSeats * YEARLY_DISCOUNT) : 0
      const extraCents = extra * EXTRA_BOOKING_CENTS
      return { plan, seats, seatsCents, discountCents, extra, extraCents, totalCents: seatsCents - discountCents + extraCents }
    })
  return quotes.reduce((best, q) => (q.totalCents < best.totalCents ? q : best))
}

/** Why this plan: the sentence under the plan's name. */
export const reason = (q: Quote, bookings: number) => {
  const index = plans.findIndex((p) => p.id === q.plan.id)
  const below = plans[index - 1]
  if (below === undefined) {
    return q.extra === 0
      ? "Solo covers your team and every booking."
      : `Solo covers your team; ${count(q.extra)} extra bookings cost ${money(q.extraCents)}.`
  }
  if (seats(q) > below.cap) return `${below.name} holds up to ${count(below.cap)} practitioners, so ${q.plan.name} is the smallest plan that fits.`
  return `${below.name} would need ${count(extraBookings(below, bookings))} extra bookings a month, so ${q.plan.name} costs less.`
}

const seats = (q: Quote) => q.seats

const Message = UiSchema.TaggedEnum({
  ChangedSeats: { value: Schema.Number },
  ChangedBookings: { index: Schema.Number },
  ChangedPeriod: { yearly: Schema.Boolean }
})

export const UsagePricing = Html.component({
  name: "UsagePricing",
  model: Schema.Struct({ seats: Schema.Number, bookingIndex: Schema.Number, yearly: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ seats: 6, bookingIndex: 5, yearly: false }),
  update: {
    ChangedSeats: ($, { value }) => $.evolve({ seats: Math.min(maxPractitioners, Math.max(1, value)) }),
    ChangedBookings: ($, { index }) =>
      $.evolve({ bookingIndex: Math.min(bookingStops.length - 1, Math.max(0, index)) }),
    ChangedPeriod: ($, { yearly }) => $.evolve({ yearly })
  },
  view: (h, model) => {
    const bookings = bookingStops[model.bookingIndex]!
    const q = quote(model.seats, bookings, model.yearly)
    const spec = specs[q.plan.id]
    const planIndex = plans.findIndex((p) => p.id === q.plan.id)
    // The cap marker on the practitioner slider: this plan's, or the one below for the open-ended plan.
    const capPlan = Number.isFinite(q.plan.cap) ? q.plan : plans[planIndex - 1]!
    const capPos = ((capPlan.cap - 1) / (maxPractitioners - 1)) * 100
    const bookingPos = (i: number) => (i / (bookingStops.length - 1)) * 100

    const line = (key: string, label: string, value: string, className = "") =>
      h.div.key(key).class(cn("flex items-baseline justify-between gap-4 text-sm", className)).children(
        h.span.class("text-muted-foreground").children(label),
        h.span.class("font-medium tabular-nums").children(value)
      )

    const row = (label: string, value: string) =>
      h.div.key(label).class("flex items-baseline justify-between py-1.5 text-sm").children(
        h.dt.class("text-muted-foreground").children(label),
        h.dd.class("font-medium tabular-nums text-foreground").children(value)
      )

    const control = (
      label: string,
      value: string,
      slider: ReturnType<typeof StopSlider<any>>,
      labels: ReadonlyArray<{ text: string; pos: number }>,
      key: string
    ) =>
      h.div.key(key).class("flex flex-col gap-3").children(
        h.div.class("flex items-baseline justify-between gap-4 text-sm").children(
          h.span.class("font-medium").children(label),
          h.span.class("tabular-nums text-muted-foreground").children(value)
        ),
        slider,
        h.div.class("relative mt-0 h-4 text-xs tabular-nums text-muted-foreground").attr("aria-hidden", "true").children(
          ...labels.map((l) =>
            h.span
              .key(l.text)
              .class(
                cn(
                  "absolute top-0 whitespace-nowrap",
                  l.pos <= 0 ? "" : l.pos >= 100 ? "-translate-x-full" : "-translate-x-1/2"
                )
              )
              .attr("style", `left:${l.pos}%`)
              .children(l.text)
          )
        )
      )

    return h.section
      .class("w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm")
      .attr("aria-labelledby", "usage-pricing-title")
      .children(
        h.div.class("grid grid-cols-[1fr_22rem] gap-6 p-8").children(
          h.div.class("flex flex-col gap-6").children(
            h.header.class("flex flex-col gap-1").children(
              h.h2.attr("id", "usage-pricing-title").class("text-xl font-semibold tracking-tight")
                .children("Find your Fernhill plan"),
              h.p.class("text-sm text-muted-foreground")
                .children("Tell us how big your clinic is. We pick the cheapest plan and show how the price adds up.")
            ),
            h.div.class("flex flex-col gap-6").children(
              control(
                "Practitioners",
                plural(model.seats, "practitioner", "practitioners"),
                StopSlider(h, {
                  key: "usage-pricing-seats",
                  label: "Practitioners",
                  index: model.seats - 1,
                  max: maxPractitioners - 1,
                  onIndex: (i) => Message.ChangedSeats({ value: i + 1 })
                }),
                [
                  { text: "1", pos: 0 },
                  { text: `${capPlan.name} up to ${count(capPlan.cap)}`, pos: capPos },
                  { text: String(maxPractitioners), pos: 100 }
                ],
                "seats"
              ),
              control(
                "Bookings a month",
                count(bookings),
                StopSlider(h, {
                  key: "usage-pricing-bookings",
                  label: "Bookings a month",
                  index: model.bookingIndex,
                  max: bookingStops.length - 1,
                  onIndex: (index) => Message.ChangedBookings({ index })
                }),
                [
                  { text: count(bookingStops[0]), pos: 0 },
                  { text: count(10000), pos: bookingPos(7) },
                  { text: count(bookingStops[bookingStops.length - 1]!), pos: 100 }
                ],
                "bookings"
              )
            ),
            BillingToggle(h, {
              key: "usage-pricing-period",
              yearly: model.yearly,
              onChange: (yearly) => Message.ChangedPeriod({ yearly }),
              className: "w-fit"
            }),
            h.div.class("flex flex-col gap-3 rounded-xl border border-border p-4").children(
              line(
                "seats",
                `${q.plan.name} seats, ${plural(q.seats, "seat", "seats")} at ${money(q.plan.monthlyCents)}`,
                money(q.seatsCents),
                "text-muted-foreground"
              ).class("[&>span:last-child]:text-foreground"),
              q.discountCents > 0
                ? line("discount", "Yearly billing, 20% off seats", `-${money(q.discountCents)}`, "text-muted-foreground")
                : null,
              q.extra > 0
                ? line(
                    "extra",
                    `${count(q.extra)} extra bookings at $0.03`,
                    money(q.extraCents),
                    "text-muted-foreground"
                  )
                : null,
              h.div.key("rule").class("h-px w-full bg-border").attr("role", "none"),
              h.div.key("total").class("flex items-baseline justify-between gap-4").children(
                h.span.class("text-sm font-medium").children("Estimated a month"),
                h.span.class("text-lg font-semibold tabular-nums").children(money(q.totalCents))
              )
            )
          ),
          h.aside.class("flex flex-col gap-6 rounded-xl border border-border bg-background p-5").children(
            h.div.class("flex flex-col gap-1.5").children(
              h.div.class("grid grid-cols-3 gap-1.5").attr("aria-hidden", "true").children(
                ...plans.map((p, i) =>
                  h.span
                    .key(p.id)
                    .class(cn("h-1.5 rounded-full", i <= planIndex ? segmentClass[i] : "bg-secondary"))
                )
              ),
              h.div.class("grid grid-cols-3 gap-1.5 text-xs").attr("aria-hidden", "true").children(
                ...plans.map((p, i) =>
                  h.span
                    .key(p.id)
                    .class(i === planIndex ? "text-foreground" : "text-muted-foreground")
                    .children(p.name)
                )
              ),
              h.p.class("sr-only").attr("aria-live", "polite").children(`Recommended: ${q.plan.name}`)
            ),
            h.div.class("flex flex-col gap-2").children(
              h.h3.class("text-2xl font-semibold tracking-tight").children(q.plan.name),
              h.p.class("text-sm text-muted-foreground").children(reason(q, bookings))
            ),
            h.p.class("flex items-baseline gap-1.5").children(
              h.span.class("text-3xl font-semibold tabular-nums tracking-tight").children(money(q.totalCents)),
              h.span.class("text-sm text-muted-foreground").children(model.yearly ? "a month, billed yearly" : "a month")
            ),
            h.dl.class("flex flex-col").children(
              row("Practitioners", Number.isFinite(q.plan.cap) ? `Up to ${count(q.plan.cap)}` : "No limit"),
              row("Bookings a month", count(spec.bookings)),
              row("Room calendars", spec.rooms),
              row("Reminders", spec.reminders),
              ...(spec.frontDesk ? [row("Front desk check-in", "Included")] : []),
              ...(spec.reports ? [row("Reports across clinics", "Included")] : [])
            ),
            h.div.class("flex flex-col gap-3").children(
              Button(h, { size: "lg" })
                .class("w-full")
                .children(`Start a free trial of ${q.plan.name}`, Icon(h, ChevronRight, { className: "size-4" })),
              h.p.class("text-center text-xs text-muted-foreground")
                .children("14 days free. Fernhill asks for no card until the trial ends.")
            )
          )
        )
      )
  }
})
