import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { RollingNumber } from "./_roll"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { NumberInput } from "@/components/ui/number-input"
import { RadioGroup } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Icon, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CircleCheck, CreditCard, Lock, cents, usd } from "./_billing"

// Live checkout: pick a plan, seats and add-ons while the order summary
// recomputes, then pay and get a receipt.

const PLANS = [
  { id: "solo", name: "Solo", monthly: 14, blurb: "Booking page and reminders", maxSeats: 5 },
  { id: "practice", name: "Practice", monthly: 24, blurb: "Check-in and room calendars", maxSeats: 25 },
  { id: "group", name: "Group", monthly: 38, blurb: "Every clinic in one account", maxSeats: 100 }
] as const

const ADDONS = [
  { id: "texts", name: "Reminder text pack", blurb: "2,000 more texts a month", monthly: 29 },
  { id: "rooms", name: "Extra room calendars", blurb: "Four more rooms to book", monthly: 15 },
  { id: "support", name: "Priority support", blurb: "Answers within two hours", monthly: 49 }
] as const

const YEARLY_DISCOUNT = 0.2
const TAX_RATE = 0.08
const COUPONS: Readonly<Record<string, number>> = { WELCOME10: 0.1 }

type Period = "monthly" | "yearly"

/** Everything the order summary shows, from the picked options. */
export const computeOrder = (opts: {
  readonly period: Period
  readonly plan: string
  readonly seats: number
  readonly addons: ReadonlyArray<string>
  readonly coupon: string | null
}) => {
  const plan = PLANS.find((p) => p.id === opts.plan) ?? PLANS[1]
  const months = opts.period === "yearly" ? 12 : 1
  const seatPrice = cents(opts.period === "yearly" ? plan.monthly * (1 - YEARLY_DISCOUNT) : plan.monthly)
  const planTotal = cents(seatPrice * opts.seats * months)
  const addons = ADDONS.filter((a) => opts.addons.includes(a.id)).map((a) => ({
    ...a,
    total: cents(a.monthly * months)
  }))
  const subtotal = cents(planTotal + addons.reduce((sum, a) => sum + a.total, 0))
  const rate = opts.coupon === null ? 0 : (COUPONS[opts.coupon] ?? 0)
  const discount = cents(subtotal * rate)
  const tax = cents((subtotal - discount) * TAX_RATE)
  return { plan, months, seatPrice, planTotal, addons, subtotal, discount, tax, total: cents(subtotal - discount + tax) }
}

const Message = UiSchema.TaggedEnum({
  PickedPeriod: { period: Schema.Literals(["monthly", "yearly"]) },
  PickedPlan: { plan: Schema.String },
  ChangedSeats: { seats: Schema.Number },
  ToggledAddon: { id: Schema.String, on: Schema.Boolean },
  OpenedCoupon: {},
  EditedCoupon: { value: Schema.String },
  AppliedCoupon: {},
  RemovedCoupon: {},
  EditedEmail: { value: Schema.String },
  Paid: { method: Schema.String },
  Reset: {}
})

const CheckoutLive = Html.component({
  name: "CheckoutLive",
  model: Schema.Struct({
    period: Schema.Literals(["monthly", "yearly"]),
    plan: Schema.String,
    seats: Schema.Number,
    addons: Schema.Array(Schema.String),
    couponOpen: Schema.Boolean,
    couponDraft: Schema.String,
    couponError: Schema.NullOr(Schema.String),
    coupon: Schema.NullOr(Schema.String),
    email: Schema.String,
    emailError: Schema.Boolean,
    paidWith: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({
    period: "yearly",
    plan: "practice",
    seats: 8,
    addons: ["support"],
    couponOpen: false,
    couponDraft: "",
    couponError: null,
    coupon: null,
    email: "accounts@harbourstreet.example",
    emailError: false,
    paidWith: null
  }),
  update: {
    PickedPeriod: ($, { period }) => $.evolve({ period }),
    PickedPlan: ($, { plan }) => {
      const picked = PLANS.find((p) => p.id === plan)
      if (picked === undefined) return $.model
      return $.evolve({ plan, seats: Math.min($.model.seats, picked.maxSeats) })
    },
    ChangedSeats: ($, { seats }) => {
      const plan = PLANS.find((p) => p.id === $.model.plan) ?? PLANS[1]
      return $.evolve({ seats: Math.max(1, Math.min(plan.maxSeats, Math.round(seats))) })
    },
    ToggledAddon: ($, { id, on }) =>
      $.evolve({ addons: on ? [...$.model.addons.filter((a) => a !== id), id] : $.model.addons.filter((a) => a !== id) }),
    OpenedCoupon: ($) => $.evolve({ couponOpen: true }),
    EditedCoupon: ($, { value }) => $.evolve({ couponDraft: value, couponError: null }),
    AppliedCoupon: ($) => {
      const code = $.model.couponDraft.trim().toUpperCase()
      if (COUPONS[code] === undefined) return $.evolve({ couponError: code === "" ? "Enter a coupon code." : "That coupon is not valid." })
      return $.evolve({ coupon: code, couponOpen: false, couponDraft: "", couponError: null })
    },
    RemovedCoupon: ($) => $.evolve({ coupon: null }),
    EditedEmail: ($, { value }) => $.evolve({ email: value, emailError: false }),
    Paid: ($, { method }) =>
      /^\S+@\S+\.\S+$/.test($.model.email.trim()) ? $.evolve({ paidWith: method }) : $.evolve({ emailError: true }),
    Reset: ($) => $.evolve({ paidWith: null })
  },
  view: (h, model) => {
    const order = computeOrder({
      period: model.period,
      plan: model.plan,
      seats: model.seats,
      addons: model.addons,
      coupon: model.coupon
    })
    const period = model.period

    const sumRow = (label: string, value: string, className?: string) =>
      h.div
        .class(cn("flex items-center justify-between text-sm", className))
        .children(h.span.class("text-muted-foreground").children(label), h.span.class("tabular-nums").children(RollingNumber(h, { key: `sum-${label}`, text: value })))

    const line = (title: string, detail: string, amount: string) =>
      h.div.class("flex items-start justify-between gap-3 py-2.5").children(
        h.div.children(h.p.class("text-sm font-medium leading-5").children(title), h.p.class("text-xs text-muted-foreground").children(detail)),
        h.p.class("text-sm font-medium tabular-nums").children(RollingNumber(h, { key: `line-${title}`, text: amount }))
      )

    const summaryLines = [
      line(
        `${order.plan.name} plan`,
        `${model.seats} ${model.seats === 1 ? "seat" : "seats"} at ${usd(order.seatPrice)} for ${order.months} ${order.months === 1 ? "month" : "months"}`,
        usd(order.planTotal)
      ),
      ...order.addons.map((a) =>
        line(a.name, `${usd(a.monthly).replace(".00", "")} a month for ${order.months} ${order.months === 1 ? "month" : "months"}`, usd(a.total))
      )
    ].flatMap((l, i) => (i === 0 ? [l] : [Separator(h), l]))

    const coupon =
      model.coupon !== null
        ? h.div
            .class("flex items-center justify-between py-2 text-sm text-success")
            .children(
              h.span.children(`${model.coupon} applied, ${(COUPONS[model.coupon] ?? 0) * 100}% off`),
              Button(h, { variant: "ghost", size: "sm", className: "h-7 px-2 text-xs" })
                .on("click", Message.RemovedCoupon())
                .children("Remove")
            )
        : model.couponOpen
          ? h.form
              .class("flex flex-col gap-1.5 py-2")
              .on("submit", Message.AppliedCoupon(), { preventDefault: true })
              .children(
                h.div.class("flex gap-2").children(
                  Input(h, { size: "sm" })
                    .attr("type", "text")
                    .attr("aria-label", "Coupon code")
                    .attr("placeholder", "Coupon code (try WELCOME10)")
                    .attr("autocomplete", "off")
                    .value(model.couponDraft)
                    .on("input", ({ value }) => Message.EditedCoupon({ value })),
                  Button(h, { variant: "secondary", size: "sm" }).attr("type", "submit").children("Apply")
                ),
                model.couponError === null
                  ? ""
                  : h.p.class("text-xs text-destructive").attr("role", "alert").children(model.couponError)
              )
          : Button(h, { variant: "ghost", className: "my-1 w-full justify-start gap-2 px-3 text-sm font-medium text-foreground" })
              .on("click", Message.OpenedCoupon())
              .children(Icon(h, Plus, { className: "size-3.5" }), "Add a coupon")

    const summary = h.aside
      .class("self-start rounded-xl border border-border bg-card p-5 shadow-sm")
      .attr("aria-label", "Order summary")
      .children(
        h.h2.class("mb-2 text-base font-medium").children("Order summary"),
        h.div.children(summaryLines),
        Separator(h),
        coupon,
        h.div.class("flex flex-col gap-3 py-3").children(
          sumRow("Subtotal", usd(order.subtotal)),
          order.discount > 0 ? sumRow(`Coupon ${model.coupon}`, `-${usd(order.discount)}`, "[&>span:last-child]:text-success") : "",
          sumRow("Sales tax, 8%", usd(order.tax))
        ),
        Separator(h),
        h.div.class("flex items-baseline justify-between pt-3").children(
          h.span.class("text-sm font-medium").children("Due today"),
          h.span.class("text-2xl font-medium tabular-nums").attr("aria-live", "polite").children(RollingNumber(h, { key: "order-total", text: usd(order.total) }))
        )
      )

    if (model.paidWith !== null) {
      const method = model.paidWith
      return h.div.class("grid gap-6 text-foreground").children(
        h.div.class("mx-auto flex w-full max-w-md flex-col gap-5 rounded-xl border border-border bg-card p-6").attr("role", "status").children(
          h.div.class("flex flex-col items-center gap-2 text-center").children(
            h.div
              .class("flex size-12 items-center justify-center rounded-full bg-success/20 text-success")
              .children(Icon(h, CircleCheck, { className: "size-6" })),
            h.h2.class("text-lg font-semibold").children("Payment received"),
            h.p.class("text-sm text-muted-foreground").children(`Receipt sent to ${model.email.trim()}`)
          ),
          Separator(h),
          h.div.children(summaryLines),
          Separator(h),
          h.div.class("flex flex-col gap-2").children(
            sumRow("Subtotal", usd(order.subtotal)),
            order.discount > 0 ? sumRow(`Coupon ${model.coupon}`, `-${usd(order.discount)}`) : "",
            sumRow("Sales tax, 8%", usd(order.tax)),
            sumRow("Paid with", method),
            h.div.class("flex items-baseline justify-between pt-1").children(
              h.span.class("text-sm font-medium").children("Total paid"),
              h.span.class("text-2xl font-medium tabular-nums").children(RollingNumber(h, { key: "order-total", text: usd(order.total) }))
            )
          ),
          Button(h, { variant: "outline" }).on("click", Message.Reset()).children("Start a new order")
        )
      )
    }

    const payTop = h.div.class("grid grid-cols-2 gap-2").children(
      Button(h, { variant: "outline", className: "h-10" })
        .on("click", Message.Paid({ method: "wallet" }))
        .children("Pay with your wallet"),
      Button(h, { variant: "outline", className: "h-10" })
        .on("click", Message.Paid({ method: "bank account" }))
        .children("Pay from your bank")
    )

    const divider = h.div.class("flex items-center gap-4").children(
      Separator(h).class("flex-1"),
      h.span.class("text-xs text-muted-foreground").children("Or pay with a saved card"),
      Separator(h).class("flex-1")
    )

    const periodButton = (value: Period, label: string, extra?: unknown) =>
      Button(h, {
        variant: "ghost",
        className: cn(
          "h-9 rounded-full px-4 text-sm",
          period === value ? "bg-background text-foreground shadow-sm hover:bg-background" : "text-muted-foreground"
        )
      })
        .attr("aria-pressed", period === value ? "true" : "false")
        .on("click", Message.PickedPeriod({ period: value }))
        .children(label, (extra ?? "") as any)

    const planHeader = h.div.class("flex items-center justify-between").children(
      h.h3.class("text-sm font-medium").attr("id", "live-plan").children("Plan"),
      h.div
        .class("flex items-center gap-1 rounded-full bg-muted p-1")
        .attr("role", "group")
        .attr("aria-label", "Billing period")
        .children(
          periodButton("monthly", "Monthly"),
          periodButton("yearly", "Yearly", h.span.class("ml-2 text-xs font-medium text-success").children("Save 20%"))
        )
    )

    const planCard = (g: any, p: (typeof PLANS)[number]) => {
      const id = `live-plan-${p.id}`
      const price = cents(period === "yearly" ? p.monthly * (1 - YEARLY_DISCOUNT) : p.monthly)
      return h.label
        .attr("for", id)
        .class(
          cn(
            "relative flex cursor-pointer flex-col gap-1 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-secondary/50",
            "has-[[data-state=checked]]:border-blue-400 has-[[data-state=checked]]:bg-blue-400/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          )
        )
        .children(
          h.span.class("text-sm font-medium").children(p.name),
          h.span.class("flex items-baseline gap-1 whitespace-nowrap").children(
            h.span.class("text-base font-semibold tabular-nums").children(RollingNumber(h, { key: `plan-price-${price}`.replace(/[^a-z0-9-]/g, "-"), text: usd(price) })),
            h.span.class("whitespace-nowrap text-xs text-muted-foreground").children("a seat a month")
          ),
          h.span.class("text-xs text-muted-foreground").children(p.blurb),
          g.item(p.id, { id, className: "sr-only" })
        )
    }

    const plans = RadioGroup(h, {
      key: "checkout-live-plan",
      value: model.plan,
      onValueChange: (plan) => Message.PickedPlan({ plan }),
      attrs: { "aria-labelledby": "live-plan" },
      className: "grid-cols-3 gap-3",
      view: (g) => g.root().children(PLANS.map((p) => planCard(g, p)))
    })

    const seats = h.div.class("flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5").children(
      h.div.children(
        h.label.attr("for", "live-seats").class("block text-sm font-medium").children("Practitioner seats"),
        h.p.class("text-xs text-muted-foreground").children(`${order.plan.name} holds up to ${order.plan.maxSeats}`)
      ),
      NumberInput(h, {
        value: model.seats,
        min: 1,
        max: order.plan.maxSeats,
        className: "h-9 w-32 rounded-full",
        attrs: { id: "live-seats" },
        onChange: (seats) => Message.ChangedSeats({ seats })
      })
    )

    const addons = h.div.class("flex flex-col gap-3").children(
      h.h3.class("text-sm font-medium").children("Add-ons"),
      h.div.class("divide-y divide-border rounded-lg border border-border bg-card").children(
        ADDONS.map((a) => {
          const id = `live-addon-${a.id}`
          return h.div.key(id).class("flex items-center gap-3 px-3 py-3").children(
            Checkbox(h, {
              key: id,
              id,
              className: "data-[state=unchecked]:border-muted-foreground/40",
              checked: model.addons.includes(a.id),
              onCheckedChange: (on) => Message.ToggledAddon({ id: a.id, on })
            }),
            h.label.attr("for", id).class("flex min-w-0 flex-1 cursor-pointer flex-col").children(
              h.span.class("text-sm font-medium leading-5").children(a.name),
              h.span.class("text-xs text-muted-foreground").children(a.blurb)
            ),
            h.span.class("text-sm font-medium tabular-nums").children(
              usd(a.monthly).replace(".00", ""),
              h.span.class("ml-1 text-xs font-normal text-muted-foreground").children("a month")
            )
          )
        })
      )
    )

    const payment = h.div.class("flex flex-col gap-3").children(
      h.h3.class("text-sm font-medium").children("Payment"),
      h.div.class("flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-3").children(
        Icon(h, CreditCard, { className: "size-[1.125rem] shrink-0 text-blue-400" }),
        h.div.children(
          h.p.class("text-sm font-medium leading-5").children("Visa ending 4242"),
          h.p.class("text-xs text-muted-foreground").children("Saved on this account, expires 08/28")
        )
      )
    )

    const receipt = h.div.class("flex flex-col gap-2").children(
      h.label.attr("for", "live-email").class("text-sm font-medium").children("Send the receipt to"),
      Input(h, { className: "h-10" })
        .attr("id", "live-email")
        .attr("type", "email")
        .attr("autocomplete", "off")
        .attr("aria-invalid", model.emailError ? "true" : undefined)
        .value(model.email)
        .on("input", ({ value }) => Message.EditedEmail({ value })),
      model.emailError ? h.p.class("text-xs text-destructive").attr("role", "alert").children("Enter a valid email address.") : ""
    )

    return h.div.class("grid grid-cols-[minmax(0,1fr)_22rem] items-start gap-6 text-foreground").children(
      h.div.class("flex flex-col gap-6").children(
        h.div.class("flex flex-col gap-4").children(payTop, divider),
        h.div.class("flex flex-col gap-3").children(planHeader, plans, seats),
        addons,
        payment,
        h.div.class("flex flex-col gap-3").children(
          receipt,
          Button(h, { size: "lg", className: "w-full" })
            .on("click", Message.Paid({ method: "Visa ending 4242" }))
            .children(Icon(h, Lock, { className: "size-3.5" }), `Pay ${usd(order.total)}`)
        )
      ),
      summary
    )
  }
})

export { CheckoutLive }
