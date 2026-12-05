import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { RadioGroup } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { RollingNumber } from "./_roll"
import { TICK_SLIDER_CLASS, TICK_SLIDER_RING } from "./_pricing"
import { Switch } from "@/components/ui/switch"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { CreditCard, TriangleAlert, cents, int, usd } from "./_billing"

// Credit top-up: pick a credit pack or a custom amount, set auto top-up,
// and buy more reminder credits.

const CREDITS_PER_DAY = 84
const CUSTOM_RATE = 0.018
const SLIDER_MIN = 500
const SLIDER_MAX = 20000

const PACKS = [
  { id: "p1", credits: 1000, bonus: 0, price: 20 },
  { id: "p5", credits: 5000, bonus: 500, price: 90 },
  { id: "p12", credits: 12000, bonus: 2000, price: 200 }
] as const

const CARDS = ["Visa ending 4242", "Mastercard ending 4444"] as const

// Daily reminders sent over the last 14 days, as a share of the busiest day.
const USAGE: ReadonlyArray<{ readonly height: number; readonly weekend: boolean }> = [
  { height: 38, weekend: true },
  { height: 88, weekend: false },
  { height: 92, weekend: false },
  { height: 98, weekend: false },
  { height: 94, weekend: false },
  { height: 100, weekend: false },
  { height: 40, weekend: true },
  { height: 36, weekend: true },
  { height: 94, weekend: false },
  { height: 100, weekend: false },
  { height: 90, weekend: false },
  { height: 98, weekend: false },
  { height: 93, weekend: false },
  { height: 46, weekend: true }
]

/** The order for a selected pack, or for a custom amount (`pack` is `custom`). */
export const quote = (pack: string, custom: number) => {
  const p = PACKS.find((x) => x.id === pack)
  if (p !== undefined) return { credits: p.credits, bonus: p.bonus, total: p.price }
  return { credits: custom, bonus: 0, total: cents(custom * CUSTOM_RATE) }
}

const Message = UiSchema.TaggedEnum({
  PickedPack: { pack: Schema.String },
  SlidAmount: { credits: Schema.Number },
  ToggledAuto: { on: Schema.Boolean },
  ChangedCard: {},
  Bought: {}
})

const CreditTopup = Html.component({
  name: "CreditTopup",
  model: Schema.Struct({
    pack: Schema.String,
    custom: Schema.Number,
    auto: Schema.Boolean,
    card: Schema.Number,
    balance: Schema.Number,
    notice: Schema.NullOr(Schema.String)
  }),
  message: Message
}).make({
  init: () => ({ pack: "p5", custom: 5000, auto: false, card: 0, balance: 412, notice: null }),
  update: {
    PickedPack: ($, { pack }) => {
      const p = PACKS.find((x) => x.id === pack)
      return p === undefined ? $.model : $.evolve({ pack, custom: p.credits, notice: null })
    },
    SlidAmount: ($, { credits }) =>
      $.evolve({ pack: "custom", custom: Math.max(SLIDER_MIN, Math.min(SLIDER_MAX, credits)), notice: null }),
    ToggledAuto: ($, { on }) => $.evolve({ auto: on }),
    ChangedCard: ($) => $.evolve({ card: ($.model.card + 1) % CARDS.length }),
    Bought: ($) => {
      const q = quote($.model.pack, $.model.custom)
      const added = q.credits + q.bonus
      return $.evolve({
        balance: $.model.balance + added,
        notice: `Added ${int(added)} credits for ${usd(q.total)}.`
      })
    }
  },
  view: (h, model) => {
    const q = quote(model.pack, model.custom)
    const daysLeft = Math.floor(model.balance / CREDITS_PER_DAY)
    const low = daysLeft < 7

    const packCard = (g: any, p: (typeof PACKS)[number]) => {
      const id = `topup-${p.id}`
      return h.label
        .attr("for", id)
        .class(
          cn(
            "flex cursor-pointer flex-col items-start gap-1 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-secondary/50",
            "has-[[data-state=checked]]:border-blue-400 has-[[data-state=checked]]:bg-blue-400/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
          )
        )
        .children(
          h.span.class("text-sm font-semibold").children(`${int(p.credits)} credits`),
          p.bonus > 0
            ? Badge(h, { variant: "success-light" }).children(`+${int(p.bonus)} bonus`)
            : "",
          h.span.class("text-sm text-muted-foreground").children(usd(p.price).replace(".00", "")),
          g.item(p.id, { id, className: "sr-only" })
        )
    }

    const packs = RadioGroup(h, {
      key: "topup-pack",
      value: model.pack,
      onValueChange: (pack) => Message.PickedPack({ pack }),
      attrs: { "aria-labelledby": "topup-choose" },
      className: "grid-cols-3 gap-3",
      view: (g) => g.root().children(PACKS.map((p) => packCard(g, p)))
    })

    const chart = h.div.class("flex flex-col gap-2").children(
      h.div
        .class("flex h-24 items-end gap-1.5")
        .attr("role", "img")
        .attr("aria-label", "Reminders sent per day over the last 14 days, weekends in a second colour")
        .children(
          USAGE.map((d, i) =>
            h.div
              .key(`bar-${i}`)
              .class(cn("flex-1 rounded-sm", d.weekend ? "bg-green-400/80" : "bg-blue-400"))
              .style({ height: `${d.height}%` })
          )
        ),
      h.div.class("flex items-center justify-between text-xs text-muted-foreground").children(
        h.span.children("Oct 18"),
        h.span.class("flex items-center gap-3").children(
          h.span.class("flex items-center gap-1.5").children(h.span.class("size-2 rounded-full bg-blue-400"), "Weekday"),
          h.span.class("flex items-center gap-1.5").children(h.span.class("size-2 rounded-full bg-green-400/80"), "Weekend")
        ),
        h.span.children("Today")
      )
    )

    return h.div.class("grid grid-cols-2 gap-12 text-foreground").children(
      h.div.class("flex flex-col gap-5 pt-1").children(
        h.div.class("flex flex-col gap-1.5").children(
          h.h2.class("text-lg font-medium tracking-tight").children("Reminder credits"),
          h.p.class("text-sm text-muted-foreground").children("Every text reminder to a patient uses one credit.")
        ),
        h.div.class("flex flex-col gap-1").children(
          h.p.class("text-sm text-muted-foreground").children("Balance"),
          h.div.class("flex items-end justify-between").children(
            h.p.class("flex items-baseline gap-2").attr("aria-live", "polite").children(
              h.span.class("text-4xl font-semibold leading-none tabular-nums tracking-tight").children(RollingNumber(h, { key: "balance", text: int(model.balance) })),
              h.span.class("text-sm text-muted-foreground").children("credits")
            ),
            low
              ? Badge(h, { variant: "warning-light", size: "lg", className: "bg-yellow-400/15 text-yellow-300" }).children(
                  Icon(h, TriangleAlert, { className: "size-3.5" }),
                  "Running low"
                )
              : Badge(h, { variant: "success-light", size: "lg" }).children("Well stocked")
          )
        ),
        h.p.class("text-sm").children(
          "About ",
          h.span.class("font-semibold").children(`${daysLeft} ${daysLeft === 1 ? "day" : "days"}`),
          ` left at ${CREDITS_PER_DAY} credits a day.`
        ),
        chart
      ),
      h.div.class("flex flex-col gap-5").children(
        h.div.class("flex flex-col gap-3").children(
          h.h3.attr("id", "topup-choose").class("text-sm font-medium").children("Choose a pack"),
          packs
        ),
        h.div.class("flex flex-col gap-3").children(
          h.div.class("flex items-center justify-between").children(
            h.label.attr("id", "topup-custom").class("text-sm font-medium").children("Or set your own amount"),
            h.span.class("text-sm text-muted-foreground tabular-nums").children(RollingNumber(h, { key: "custom-amount", text: int(model.custom) }), " credits")
          ),
          h.div.class(TICK_SLIDER_RING).children(Slider(h, {
            key: "topup-amount",
            value: [model.custom],
            min: SLIDER_MIN,
            max: SLIDER_MAX,
            step: 500,
            onValueChange: ([credits]) => (credits === undefined ? undefined : Message.SlidAmount({ credits })),
            className: TICK_SLIDER_CLASS,
            attrs: { "aria-labelledby": "topup-custom" }
          }))
        ),
        h.div.class("flex items-center justify-between gap-4 rounded-lg border border-border bg-card px-3.5 py-3").children(
          h.div.children(
            h.label.attr("for", "topup-auto").class("block text-sm font-medium").children("Top up on its own"),
            h.p
              .class("text-xs text-muted-foreground")
              .children("Buy this amount again when the balance runs low.")
          ),
          Switch(h, {
            key: "topup-auto",
            id: "topup-auto",
            checked: model.auto,
            onCheckedChange: (on) => Message.ToggledAuto({ on })
          })
        ),
        h.div.class("flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-3").children(
          Icon(h, CreditCard, { className: "size-[1.125rem] shrink-0 text-blue-400" }),
          h.span.class("flex-1 text-sm font-medium").children(CARDS[model.card]!),
          Button(h, { variant: "ghost", className: "font-medium text-foreground" })
            .on("click", Message.ChangedCard())
            .children("Change")
        ),
        Separator(h),
        h.div.class("flex items-end justify-between").children(
          h.div.children(
            h.p.class("text-sm font-medium").children("Total"),
            h.p
              .class("text-xs text-muted-foreground")
              .children(
                q.bonus > 0
                  ? `${int(q.credits)} credits plus ${int(q.bonus)} bonus, no tax on credits`
                  : `${int(q.credits)} credits, no tax on credits`
              )
          ),
          h.p.class("text-3xl font-semibold tabular-nums tracking-tight").attr("aria-live", "polite").children(RollingNumber(h, { key: "quote-total", text: usd(q.total) }))
        ),
        Button(h, { size: "lg", className: "w-full" })
          .on("click", Message.Bought())
          .children(`Buy ${int(q.credits + q.bonus)} credits`),
        model.auto
          ? h.p.class("-mt-2 text-xs text-muted-foreground").children(
              `Auto top-up is on: ${int(q.credits)} credits will be bought again when the balance runs low.`
            )
          : "",
        model.notice === null ? "" : h.p.class("-mt-2 text-xs text-success").attr("role", "status").children(model.notice)
      )
    )
  }
})

export { CreditTopup }
