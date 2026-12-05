import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RadioGroup } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Calendar, Check, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CircleCheck, CreditCard, Lock, ShieldCheck, cents, usd } from "./_billing"

// Order summary: a plan line, a promo code, the totals and a saved card to
// pay with. Promo codes change the totals; paying shows the receipt.

const SUBTOTAL = 1382.4
const TAX_RATE = 0.08875

interface Promo {
  readonly label: string
  readonly discount: (subtotal: number) => number
}

const PROMOS: Readonly<Record<string, Promo>> = {
  SPRING15: { label: "15% off", discount: (s) => cents(s * 0.15) },
  NEWCLINIC: { label: "$100 off", discount: (s) => Math.min(100, s) }
}

const CARDS = [
  { id: "visa-4242", name: "Visa ending 4242", note: "Expires 08/28", expired: false },
  { id: "card-0019", name: "Card ending 0019", note: "Expired 03/26", expired: true }
] as const

/** The order's amounts for an applied promo code (or none). */
export const totals = (code: string | null) => {
  const promo = code === null ? undefined : PROMOS[code]
  const discount = promo === undefined ? 0 : promo.discount(SUBTOTAL)
  const taxable = cents(SUBTOTAL - discount)
  const tax = cents(taxable * TAX_RATE)
  return { subtotal: SUBTOTAL, discount, tax, total: cents(taxable + tax) }
}

const Message = UiSchema.TaggedEnum({
  EditedCode: { value: Schema.String },
  AppliedCode: {},
  RemovedCode: {},
  PickedCard: { card: Schema.String },
  Paid: {}
})

const CheckoutSummary = Html.component({
  name: "CheckoutSummary",
  model: Schema.Struct({
    draft: Schema.String,
    applied: Schema.NullOr(Schema.String),
    error: Schema.NullOr(Schema.String),
    card: Schema.String,
    paid: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ draft: "", applied: null, error: null, card: "visa-4242", paid: false }),
  update: {
    EditedCode: ($, { value }) => $.evolve({ draft: value, error: null }),
    AppliedCode: ($) => {
      const code = $.model.draft.trim().toUpperCase()
      if (code === "") return $.evolve({ error: "Enter a promo code." })
      if (PROMOS[code] === undefined) return $.evolve({ error: `${code} is not a valid code.` })
      return $.evolve({ applied: code, draft: "", error: null })
    },
    RemovedCode: ($) => $.evolve({ applied: null, error: null }),
    PickedCard: ($, { card }) => {
      const picked = CARDS.find((c) => c.id === card)
      return picked === undefined || picked.expired ? $.model : $.evolve({ card })
    },
    Paid: ($) => {
      const picked = CARDS.find((c) => c.id === $.model.card)
      return picked === undefined || picked.expired ? $.model : $.evolve({ paid: true })
    }
  },
  view: (h, model) => {
    const t = totals(model.applied)
    const card = CARDS.find((c) => c.id === model.card)!
    const row = (label: string, value: string, className?: string) =>
      h.div
        .class(cn("flex items-center justify-between text-sm", className))
        .children(h.span.class("text-muted-foreground").children(label), h.span.children(value))

    const planLine = h.div.class("flex items-start gap-3").children(
      h.div
        .class("flex size-12 shrink-0 items-center justify-center rounded-lg bg-blue-400 text-white")
        .children(Icon(h, Calendar, { className: "size-5" })),
      h.div.class("min-w-0 flex-1").children(
        h.p.class("text-base font-medium leading-6").children("Fernhill Practice, yearly"),
        h.p
          .class("text-sm leading-5 text-muted-foreground")
          .children("6 practitioner seats, renews Nov 11, 2027")
      ),
      h.p.class("shrink-0 text-sm font-medium leading-6 tabular-nums").children(usd(SUBTOTAL))
    )

    if (model.paid) {
      return h.div.class("flex w-full flex-col gap-6 text-foreground").children(
        h.div.class("flex flex-col items-center gap-3 py-4 text-center").attr("role", "status").children(
          h.div
            .class("flex size-12 items-center justify-center rounded-full bg-success/20 text-success")
            .children(Icon(h, CircleCheck, { className: "size-6" })),
          h.h2.class("text-lg font-semibold tracking-tight").children("Payment received"),
          h.p
            .class("text-sm text-muted-foreground")
            .children(`${usd(t.total)} charged to ${card.name.replace("ending ", "•••• ")}.`)
        ),
        planLine,
        Separator(h),
        h.div.class("flex flex-col gap-2").children(
          row("Subtotal", usd(t.subtotal)),
          t.discount > 0 ? row(`Promo ${model.applied}`, `-${usd(t.discount)}`) : "",
          row(`Sales tax, 8.875%`, usd(t.tax))
        ),
        Separator(h),
        h.div.class("flex items-baseline justify-between").children(
          h.span.class("text-sm font-medium").children("Total paid"),
          h.span.class("text-2xl font-medium tabular-nums").children(usd(t.total))
        )
      )
    }

    const promo = h.div.class("flex flex-col gap-2").children(
      h.form
        .class("flex gap-2")
        .on("submit", Message.AppliedCode(), { preventDefault: true })
        .children(
          Input(h, { className: "h-9 flex-1 bg-background text-base" })
            .attr("type", "text")
            .attr("placeholder", "Promo code")
            .attr("aria-label", "Promo code")
            .attr("autocomplete", "off")
            .attr("aria-invalid", model.error === null ? undefined : "true")
            .value(model.draft)
            .on("input", ({ value }) => Message.EditedCode({ value })),
          Button(h, { variant: "secondary", className: "h-9 bg-background px-5 font-semibold hover:bg-background/70" })
            .attr("type", "submit")
            .children("Apply")
        ),
      model.applied !== null
        ? h.div
            .class("flex items-center justify-between text-xs text-success")
            .attr("role", "status")
            .children(
              h.span
                .class("flex items-center gap-1.5")
                .children(
                  Icon(h, Check, { className: "size-3.5" }),
                  `${model.applied} applied, ${PROMOS[model.applied]!.label}.`
                ),
              Button(h, { variant: "link", className: "h-auto p-0 text-xs text-muted-foreground" })
                .on("click", Message.RemovedCode())
                .children("Remove")
            )
        : model.error !== null
          ? h.p.class("text-xs text-destructive").attr("role", "alert").children(model.error)
          : h.p.class("text-xs text-muted-foreground").children("Try SPRING15 or NEWCLINIC.")
    )

    const cardRow = (g: any, c: (typeof CARDS)[number]) => {
      const id = `checkout-card-${c.id}`
      return h.label
        .attr("for", id)
        .class(
          cn(
            "flex cursor-pointer items-center gap-3 rounded-lg border border-border px-4 py-2.5 transition-colors",
            "hover:bg-secondary/50 has-[[data-state=checked]]:border-blue-400 has-[[data-state=checked]]:bg-blue-400/10",
            "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
            c.expired && "cursor-not-allowed"
          )
        )
        .children(
          Icon(h, CreditCard, {
            className: cn("size-[1.125rem] shrink-0", c.expired ? "text-muted-foreground" : "text-blue-400")
          }),
          h.span.class("flex min-w-0 flex-1 flex-col").children(
            h.span.class("text-sm font-medium leading-5").children(c.name),
            h.span
              .class(cn("text-xs leading-4", c.expired ? "text-orange-400" : "text-muted-foreground"))
              .children(c.note)
          ),
          g.item(c.id, { id, disabled: c.expired, className: "size-[1.125rem] shrink-0 data-[state=checked]:border-blue-400 data-[state=checked]:text-blue-400" })
        )
    }

    return h.div.class("flex w-full flex-col gap-5 text-foreground").children(
      h.h2.class("text-lg font-medium tracking-tight").children("Order summary"),
      planLine,
      promo,
      Separator(h),
      h.div.class("flex flex-col gap-3").children(
        row("Subtotal", usd(t.subtotal)),
        t.discount > 0 ? row(`Promo ${model.applied}`, `-${usd(t.discount)}`, "[&>span:last-child]:text-success") : "",
        row("Sales tax, 8.875%", usd(t.tax))
      ),
      Separator(h, { className: "-mb-1 -mt-1" }),
      h.div.class("flex items-baseline justify-between").children(
        h.span.class("text-sm font-medium").children("Total due today"),
        h.span.class("text-2xl font-medium tabular-nums").attr("aria-live", "polite").children(usd(t.total))
      ),
      h.div.class("flex flex-col gap-3").children(
        h.p.class("text-sm font-medium").attr("id", "checkout-pay-with").children("Pay with"),
        RadioGroup(h, {
          key: "checkout-summary-card",
          value: model.card,
          onValueChange: (card) => Message.PickedCard({ card }),
          attrs: { "aria-labelledby": "checkout-pay-with" },
          className: "gap-3",
          view: (g) => g.root().children(CARDS.map((c) => cardRow(g, c)))
        })
      ),
      h.div.class("flex flex-col items-center gap-3").children(
        Button(h, { size: "lg", className: "w-full" })
          .on("click", Message.Paid())
          .children(Icon(h, Lock, { className: "size-3.5" }), `Pay ${usd(t.total)}`),
        h.p
          .class("flex items-center gap-1.5 text-xs text-muted-foreground")
          .children(
            Icon(h, ShieldCheck, { className: "size-3.5" }),
            "Payments are encrypted. Fernhill never stores card numbers."
          )
      )
    )
  }
})

export { CheckoutSummary }
