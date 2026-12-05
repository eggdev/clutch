import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { RadioGroup } from "@/components/ui/radio-group"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { CircleCheck, Download, TriangleAlert, int, usd0 } from "./_billing"

// Billing overview: the plan, card, usage and invoices, with plan switching
// and a card update in place.

const PLANS = [
  { id: "solo", name: "Solo", price: 29, practitioners: 1, texts: 500, gb: 10 },
  { id: "clinic", name: "Clinic", price: 89, practitioners: 6, texts: 1500, gb: 50 },
  { id: "group", name: "Group", price: 189, practitioners: 20, texts: 5000, gb: 200 }
] as const

const USAGE = { practitioners: 5, texts: 1312, gb: 18.4 }

const INVOICES = [
  { id: "nov", date: "Nov 1, 2026", plan: "Clinic", amount: 89 },
  { id: "oct", date: "Oct 1, 2026", plan: "Clinic", amount: 89 },
  { id: "sep", date: "Sep 1, 2026", plan: "Clinic, part month", amount: 71 },
  { id: "aug", date: "Aug 1, 2026", plan: "Solo", amount: 29 }
] as const

type Plan = (typeof PLANS)[number]

/** Share of the allowance used, and the state the bar shows. */
export const usageState = (used: number, limit: number) => {
  const pct = limit === 0 ? 100 : (used / limit) * 100
  return { pct: Math.min(100, pct), state: pct > 100 ? "over" : pct >= 80 ? "near" : "ok" } as const
}

/** `MM/YY` that is a real month. Returns null when it is not. */
export const parseExpiry = (raw: string): string | null => {
  const m = /^(\d{2})\s*\/?\s*(\d{2})$/.exec(raw.trim())
  if (m === null) return null
  const month = Number(m[1])
  return month >= 1 && month <= 12 ? `${m[1]}/${m[2]}` : null
}

const Message = UiSchema.TaggedEnum({
  OpenedPlans: { plan: Schema.String },
  PickedPlan: { plan: Schema.String },
  ConfirmedPlan: {},
  ClosedPlans: {},
  OpenedCard: {},
  EditedNumber: { value: Schema.String },
  EditedExpiry: { value: Schema.String },
  EditedHolder: { value: Schema.String },
  SavedCard: {},
  ClosedCard: {}
})

const BillingOverview = Html.component({
  name: "BillingOverview",
  model: Schema.Struct({
    plan: Schema.String,
    panel: Schema.Literals(["none", "plans", "card"]),
    pick: Schema.String,
    last4: Schema.String,
    expiry: Schema.String,
    holder: Schema.String,
    draftNumber: Schema.String,
    draftExpiry: Schema.String,
    draftHolder: Schema.String,
    cardError: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({
    plan: "clinic",
    panel: "none",
    pick: "group",
    last4: "4412",
    expiry: "08/28",
    holder: "Harbour Street Physio",
    draftNumber: "",
    draftExpiry: "",
    draftHolder: "Harbour Street Physio",
    cardError: null,
    notice: null
  }),
  update: {
    OpenedPlans: ($, { plan }) => $.evolve({ panel: "plans", pick: plan, notice: null }),
    PickedPlan: ($, { plan }) => $.evolve({ pick: plan }),
    ConfirmedPlan: ($) => {
      const picked = PLANS.find((p) => p.id === $.model.pick)
      if (picked === undefined) return $.model
      return $.evolve({
        plan: picked.id,
        panel: "none",
        notice: picked.id === $.model.plan ? null : `Switched to ${picked.name}. The new price starts at your next renewal.`
      })
    },
    ClosedPlans: ($) => $.evolve({ panel: "none" }),
    OpenedCard: ($) =>
      $.evolve({ panel: "card", draftNumber: "", draftExpiry: "", draftHolder: $.model.holder, cardError: null, notice: null }),
    EditedNumber: ($, { value }) => $.evolve({ draftNumber: value, cardError: null }),
    EditedExpiry: ($, { value }) => $.evolve({ draftExpiry: value, cardError: null }),
    EditedHolder: ($, { value }) => $.evolve({ draftHolder: value, cardError: null }),
    SavedCard: ($) => {
      const digits = $.model.draftNumber.replace(/\D/g, "")
      const expiry = parseExpiry($.model.draftExpiry)
      if (digits.length < 12 || digits.length > 19) return $.evolve({ cardError: "Enter the card number." })
      if (expiry === null) return $.evolve({ cardError: "Enter the expiry as MM/YY." })
      if ($.model.draftHolder.trim() === "") return $.evolve({ cardError: "Enter the name on the card." })
      return $.evolve({
        last4: digits.slice(-4),
        expiry,
        holder: $.model.draftHolder.trim(),
        panel: "none",
        cardError: null,
        notice: "Card updated."
      })
    },
    ClosedCard: ($) => $.evolve({ panel: "none", cardError: null })
  },
  view: (h, model) => {
    const plan = PLANS.find((p) => p.id === model.plan) ?? PLANS[1]
    const nextPlan = PLANS[Math.min(PLANS.length - 1, PLANS.indexOf(plan) + 1)]!

    const cell = "flex flex-col gap-4 p-5"

    const chips = h.div.class("flex flex-wrap gap-2 text-xs").children(
      [`${plan.practitioners} ${plan.practitioners === 1 ? "practitioner" : "practitioners"}`, `${int(plan.texts)} texts a month`, `${plan.gb} GB of files`].map(
        (t) => h.span.key(t).class("rounded-full bg-secondary px-3 py-1.5 text-secondary-foreground").children(t)
      )
    )

    const planOption = (g: any, p: Plan) => {
      const id = `billing-plan-${p.id}`
      return h.label
        .attr("for", id)
        .class(
          cn(
            "flex cursor-pointer items-center gap-3 rounded-lg border border-border px-3.5 py-2.5 transition-colors hover:bg-secondary/50",
            "has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          )
        )
        .children(
          g.item(p.id, { id }),
          h.span.class("flex min-w-0 flex-1 flex-col").children(
            h.span.class("text-sm font-medium leading-5").children(p.name, p.id === model.plan ? " (current)" : ""),
            h.span
              .class("text-xs text-muted-foreground")
              .children(`${p.practitioners} practitioners, ${int(p.texts)} texts, ${p.gb} GB`)
          ),
          h.span.class("text-sm font-medium tabular-nums").children(`${usd0(p.price)} a month`)
        )
    }

    const plansPanel = h.div.class("flex flex-col gap-3").children(
      h.p.class("text-sm font-medium").attr("id", "billing-switch").children("Switch plan"),
      RadioGroup(h, {
        key: "billing-plan",
        value: model.pick,
        onValueChange: (plan) => Message.PickedPlan({ plan }),
        attrs: { "aria-labelledby": "billing-switch" },
        className: "gap-2",
        view: (g) => g.root().children(PLANS.map((p) => planOption(g, p)))
      }),
      h.div.class("flex gap-2").children(
        Button(h, { disabled: model.pick === model.plan }).on("click", Message.ConfirmedPlan()).children("Confirm plan"),
        Button(h, { variant: "ghost" }).on("click", Message.ClosedPlans()).children("Cancel")
      )
    )

    const planCell = h.div.class(cn(cell, "border-b border-border md:border-r")).children(
      h.div.class("flex items-start justify-between").children(
        h.div.children(
          h.p.class("text-sm text-muted-foreground").children("Current plan"),
          h.h3.class("mt-2 text-2xl font-semibold tracking-tight").children(plan.name)
        ),
        h.p.class("text-sm text-muted-foreground").children(
          h.span.class("text-xl font-semibold tabular-nums text-foreground").children(RollingNumber(h, { key: "plan-price", text: usd0(plan.price) })),
          " a month"
        )
      ),
      h.p.class("text-sm text-muted-foreground").children("Billed monthly, renews Dec 1, 2026"),
      chips,
      model.panel === "plans"
        ? plansPanel
        : h.div.class("flex items-center gap-4").children(
            Button(h, { disabled: plan.id === nextPlan.id })
              .on("click", Message.OpenedPlans({ plan: nextPlan.id }))
              .children("Upgrade"),
            Button(h, { variant: "ghost", className: "font-medium text-foreground" })
              .on("click", Message.OpenedPlans({ plan: plan.id }))
              .children("See all plans")
          ),
      model.notice === null ? "" : h.p.class("text-xs text-success").attr("role", "status").children(model.notice)
    )

    const field = (id: string, label: string, value: string, onInput: (v: string) => any, extra: Record<string, string> = {}) =>
      h.div.class("flex flex-col gap-1.5").children(
        h.label.attr("for", id).class("text-xs font-medium text-muted-foreground").children(label),
        Input(h, { size: "sm" })
          .attr("id", id)
          .attr("type", "text")
          .attr("autocomplete", "off")
          .attr("aria-invalid", model.cardError === null ? undefined : "true")
          .attrs(extra)
          .value(value)
          .on("input", ({ value: v }) => onInput(v))
      )

    const cardForm = h.form
      .class("flex min-w-0 flex-1 flex-col gap-3")
      .on("submit", Message.SavedCard(), { preventDefault: true })
      .children(
        field("billing-number", "Card number", model.draftNumber, (value) => Message.EditedNumber({ value }), {
          inputmode: "numeric",
          placeholder: "•••• •••• •••• ••••",
          maxlength: "23"
        }),
        h.div.class("grid grid-cols-2 gap-3").children(
          field("billing-expiry", "Expiry", model.draftExpiry, (value) => Message.EditedExpiry({ value }), {
            placeholder: "MM/YY",
            maxlength: "5"
          }),
          field("billing-holder", "Name on card", model.draftHolder, (value) => Message.EditedHolder({ value }))
        ),
        model.cardError === null ? "" : h.p.class("text-xs text-destructive").attr("role", "alert").children(model.cardError),
        h.div.class("flex gap-2").children(
          Button(h, { size: "sm" }).attr("type", "submit").children("Save card"),
          Button(h, { size: "sm", variant: "ghost" }).on("click", Message.ClosedCard()).children("Cancel")
        )
      )

    const cardVisual = h.div
      .class(
        "flex h-36 w-56 shrink-0 flex-col justify-between rounded-xl bg-gradient-to-br from-blue-400 via-teal-300/80 to-violet-400 p-4 text-white shadow-md"
      )
      .attr("role", "img")
      .attr("aria-label", `Visa card ending ${model.last4}, expires ${model.expiry}`)
      .children(
        h.div.class("flex items-center justify-between text-sm font-medium").children(h.span.children("Fernhill billing"), h.span.class("text-xs").children("Visa")),
        h.p.class("text-base tracking-widest tabular-nums").children(`•••• ${model.last4}`),
        h.div.class("flex items-center justify-between text-xs").children(h.span.children(model.holder), h.span.class("tabular-nums").children(model.expiry))
      )

    const cardCell = h.div.class(cn(cell, "border-b border-border")).children(
      h.h3.class("text-sm font-medium").children("Payment method"),
      model.panel === "card"
        ? cardForm
        : h.div.class("flex items-end gap-4").children(
            cardVisual,
            Button(h, { variant: "outline", className: "mb-0.5" }).on("click", Message.OpenedCard()).children("Update card")
          )
    )

    const meter = (id: string, label: string, used: number, limit: number, usedText: string, limitText: string, color: string) => {
      const u = usageState(used, limit)
      return h.div.key(id).class("flex flex-col gap-1.5").children(
        h.div.class("flex items-baseline justify-between text-sm").children(
          h.span.class("font-medium").attr("id", `billing-${id}`).children(label),
          h.span.class("tabular-nums text-muted-foreground").children(h.span.class("text-foreground").children(usedText), ` of ${limitText}`)
        ),
        Progress(h, { value: u.pct, className: cn("h-2", color) }).attr(
          "aria-labelledby",
          `billing-${id}`
        ),
        u.state === "ok"
          ? ""
          : Badge(h, { variant: "warning-light", className: "w-fit gap-1 bg-yellow-400/15 text-yellow-300" }).children(
              Icon(h, TriangleAlert, { className: "size-3" }),
              u.state === "over" ? "Over the limit" : "Near the limit"
            )
      )
    }

    const usageCell = h.div.class(cn(cell, "gap-5 md:border-r border-border")).children(
      h.div.children(
        h.h3.class("text-sm font-medium").children("Usage this period"),
        h.p.class("text-sm text-muted-foreground").children("Nov 1 to Nov 30")
      ),
      meter("practitioners", "Practitioners", USAGE.practitioners, plan.practitioners, `${USAGE.practitioners} seats`, `${plan.practitioners} seats`, "[&>div]:bg-blue-400"),
      meter("texts", "Reminder texts", USAGE.texts, plan.texts, `${int(USAGE.texts)} texts`, `${int(plan.texts)} texts`, "[&>div]:bg-green-400/80"),
      meter("files", "Patient files", USAGE.gb, plan.gb, `${USAGE.gb} GB`, `${plan.gb} GB`, "[&>div]:bg-orange-400")
    )

    const invoiceRow = (inv: (typeof INVOICES)[number]) => {
      const body = `Invoice ${inv.date}\n${inv.plan}\nAmount ${usd0(inv.amount)}\nStatus Paid\n`
      return h.li.key(inv.id).class("flex items-center gap-4 px-2 py-3 text-sm").children(
        h.div.class("min-w-0 flex-1").children(h.p.class("font-medium").children(inv.date), h.p.class("sr-only").children(inv.plan)),
        h.span.class("font-medium tabular-nums").children(RollingNumber(h, { key: `invoice-amount-${inv.id}`, text: usd0(inv.amount) })),
        h.span.class("flex w-16 items-center gap-1.5 text-xs text-success").children(Icon(h, CircleCheck, { className: "size-3.5" }), "Paid"),
        h.a
          .class("inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")
          .attr("href", `data:text/plain;charset=utf-8,${encodeURIComponent(body)}`)
          .attr("download", `invoice-${inv.id}.txt`)
          .attr("aria-label", `Download invoice for ${inv.date}`)
          .children(Icon(h, Download, { className: "size-4" }))
      )
    }

    const invoiceCell = h.div.class(cell).children(
      h.h3.class("text-sm font-medium").children("Invoices"),
      h.ul.class("flex flex-col").children(INVOICES.map(invoiceRow))
    )

    return h.section
      .class("overflow-hidden rounded-xl border border-border bg-card text-card-foreground")
      .attr("aria-labelledby", "billing-title")
      .children(
        h.header.class("border-b border-border px-6 py-4").children(
          h.h2.attr("id", "billing-title").class("text-base font-medium tracking-tight").children("Billing"),
          h.p.class("text-sm text-muted-foreground").children("Harbour Street Physio")
        ),
        h.div.class("grid md:grid-cols-[1.15fr_1fr]").children(planCell, cardCell, usageCell, invoiceCell)
      )
  }
})

export { BillingOverview }
