// Clinic wallet: the balance over a week, month or year, money moves
// (send, deposit, move, pay a bill) and the recent payments that follow.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Area } from "@/components/ui/charts/area"
import { AreaChart } from "@/components/ui/charts/area-chart"
import { Grid } from "@/components/ui/charts/grid"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"
import { ArrowUp, ChevronDown, Eye, EyeOff, Icon, Search, TrendingDown } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { RollingNumber } from "./_roll"
import { BellIcon, CalendarDaysIcon, CreditCardIcon, DownloadIcon, PackageIcon, RefreshCwIcon, SendIcon } from "./_plans-icons"

type Range = "week" | "month" | "year"
type ActionId = "send" | "deposit" | "move" | "bill"

const RANGES: ReadonlyArray<{ readonly id: Range; readonly label: string; readonly period: string; readonly last: string; readonly change: number }> = [
  { id: "week", label: "Week", period: "this week", last: "last week", change: 2.1 },
  { id: "month", label: "Month", period: "this month", last: "last month", change: 6.2 },
  { id: "year", label: "Year", period: "this year", last: "last year", change: 24.8 }
]

const ACTIONS: ReadonlyArray<{
  readonly id: ActionId
  readonly label: string
  readonly icon: typeof SendIcon
  readonly title: string
  readonly entry: string
  readonly sign: 1 | -1
}> = [
  { id: "send", label: "Send", icon: SendIcon, title: "Send money", entry: "Transfer sent", sign: -1 },
  { id: "deposit", label: "Deposit", icon: DownloadIcon, title: "Deposit money", entry: "Deposit", sign: 1 },
  { id: "move", label: "Move", icon: RefreshCwIcon, title: "Move to savings", entry: "Move to savings", sign: -1 },
  { id: "bill", label: "Pay bill", icon: CreditCardIcon, title: "Pay a bill", entry: "Bill payment", sign: -1 }
]

const Activity = Schema.Struct({
  id: Schema.Number,
  name: Schema.String,
  date: Schema.String,
  amount: Schema.Number,
  kind: Schema.Literals(["visit", "claims", "supply", "transfer"])
})
type Activity = typeof Activity.Type

const START_BALANCE = 18420.55
const initialActivity: ReadonlyArray<Activity> = [
  { id: 1, name: "Visit, Sam Carter", date: "Nov 10", amount: 85, kind: "visit" },
  { id: 2, name: "Northway Health claims", date: "Nov 9", amount: 1240.5, kind: "claims" },
  { id: 3, name: "Lindengrove Medical Supply", date: "Nov 8", amount: -312.4, kind: "supply" },
  { id: 4, name: "Visit, Alex Doyle", date: "Nov 8", amount: 120, kind: "visit" },
  { id: 5, name: "Visit, Jo Marsh", date: "Nov 7", amount: 85, kind: "visit" },
  { id: 6, name: "Harbour Street rent", date: "Nov 1", amount: -1850, kind: "transfer" },
  { id: 7, name: "Northway Health claims", date: "Oct 30", amount: 980.25, kind: "claims" }
]

const usd = (n: number) =>
  `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const signed = (n: number) => (n < 0 ? usd(n) : `+${usd(n)}`)
const compact = (v: number) => `$${(v / 1000).toFixed(1)}K`
const SUCCESS_TEXT = "text-green-400/80"
const BLUE = "var(--color-blue-400, oklch(0.707 0.165 254.6))"
const KIND_TINT: Readonly<Record<string, string>> = {
  visit: "bg-blue-400/15 text-blue-400",
  claims: "bg-violet-400/15 text-violet-400",
  supply: "bg-pink-400/15 text-pink-400",
  transfer: "bg-secondary text-foreground"
}

const END = new Date(2026, 10, 11)
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** A smooth deterministic series that ends at `end`: the end value is replaced by the live balance. */
const seriesFor = (range: Range, end: number): Array<{ date: Date; balance: number }> => {
  const n = range === "week" ? 7 : range === "month" ? 30 : 12
  const startRatio = range === "week" ? 0.955 : range === "month" ? 0.825 : 0.64
  const wobble = range === "week" ? 0.012 : range === "month" ? 0.03 : 0.045
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    const trend = startRatio + (1 - startRatio) * (t * t * (3 - 2 * t) * 0.6 + t * 0.4)
    const noise = Math.sin(i * 1.7) * 0.5 + Math.sin(i * 0.63 + 1) * 0.5
    const value = i === n - 1 ? end : end * (trend + noise * wobble * (1 - t * 0.6))
    const date = range === "year" ? new Date(2025, 11 + i, 11) : addDays(END, i - (n - 1))
    return { date, balance: Math.round(value * 100) / 100 }
  })
}

const iconFor = (kind: Activity["kind"]) =>
  kind === "visit" ? CalendarDaysIcon : kind === "claims" ? CreditCardIcon : kind === "supply" ? PackageIcon : RefreshCwIcon

const Message = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.Literals(["week", "month", "year"]) },
  ToggledHidden: {},
  OpenedAction: { id: Schema.Literals(["send", "deposit", "move", "bill"]) },
  EditedAmount: { value: Schema.String },
  Confirmed: {},
  Cancelled: {},
  ToggledAll: {}
})

export const WalletCard = Html.component({
  name: "WalletCardBlock",
  model: Schema.Struct({
    range: Schema.Literals(["week", "month", "year"]),
    hidden: Schema.Boolean,
    balance: Schema.Number,
    action: Schema.String,
    amount: Schema.String,
    activity: Schema.Array(Activity),
    nextId: Schema.Number,
    showAll: Schema.Boolean,
    notice: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    range: "month",
    hidden: false,
    balance: START_BALANCE,
    action: "",
    amount: "",
    activity: initialActivity,
    nextId: 8,
    showAll: false,
    notice: ""
  }),
  update: {
    PickedRange: ($, { range }) => $.evolve({ range }),
    ToggledHidden: ($) => $.evolve({ hidden: !$.model.hidden }),
    OpenedAction: ($, { id }) => ($.model.action === id ? $.evolve({ action: "", amount: "" }) : $.evolve({ action: id, amount: "", notice: "" })),
    EditedAmount: ($, { value }) => $.evolve({ amount: value.replace(/[^0-9.]/g, "").slice(0, 10) }),
    Cancelled: ($) => $.evolve({ action: "", amount: "" }),
    ToggledAll: ($) => $.evolve({ showAll: !$.model.showAll }),
    Confirmed: ($) => {
      const action = ACTIONS.find((a) => a.id === $.model.action)
      const value = Math.round((Number.parseFloat($.model.amount) || 0) * 100) / 100
      if (action === undefined || value <= 0 || (action.sign < 0 && value > $.model.balance)) return $.model
      const delta = value * action.sign
      return $.evolve({
        balance: Math.round(($.model.balance + delta) * 100) / 100,
        activity: [{ id: $.model.nextId, name: action.entry, date: "Nov 11", amount: delta, kind: "transfer" }, ...$.model.activity],
        nextId: $.model.nextId + 1,
        action: "",
        amount: "",
        notice: `${action.entry}: ${usd(Math.abs(delta))}`
      })
    }
  },
  view: (h, model) => {
    const range = RANGES.find((r) => r.id === model.range) ?? RANGES[1]!
    const series = seriesFor(model.range, model.balance)
    // The area chart fills down to zero, so plot the balance above a floor and add it back on the axis.
    const lo = Math.min(...series.map((d) => d.balance))
    const hi = Math.max(...series.map((d) => d.balance))
    const floor = Math.max(0, lo - (hi - lo) * 0.12)
    const data = series.map((d) => ({ date: d.date, balance: d.balance - floor }))
    const action = ACTIONS.find((a) => a.id === model.action)
    const amount = Math.round((Number.parseFloat(model.amount) || 0) * 100) / 100
    const tooMuch = action !== undefined && action.sign < 0 && amount > model.balance
    const canConfirm = action !== undefined && amount > 0 && !tooMuch
    const visible = model.showAll ? model.activity : model.activity.slice(0, 4)
    const iconButton = (label: string, icon: typeof Search, extra?: any) =>
      Button(h, { variant: "ghost", size: "icon-sm", className: "relative text-foreground" })
        .attr("aria-label", label)
        .children(Icon(h, icon, { size: 16 }), extra ?? "")

    return Card(h, { className: "mx-auto w-full max-w-xl" }).attr("aria-label", "Clinic wallet").children(
      h.div.attr("class", "flex items-center justify-between border-b border-border px-6 py-3").children(
        h.div.attr("class", "flex items-center gap-2 text-sm font-semibold text-foreground").children(
          h.h2.children("Harbour Street"),
          Icon(h, ChevronDown, { size: 14, className: "text-muted-foreground" })
        ),
        h.div.attr("class", "flex items-center gap-1").children(
          iconButton("Search", Search),
          iconButton("Notifications, 1 unread", BellIcon, h.span.attr("class", "absolute right-1 top-1 size-1.5 rounded-full bg-warning"))
        )
      ),
      h.div.attr("class", "px-6 pb-6 pt-5").children(
        h.div.attr("class", "flex items-start justify-between").children(
          h.div.children(
            h.p.attr("class", "text-sm text-muted-foreground").children("Available balance"),
            h.p.attr("class", "mt-1 flex items-baseline gap-2").attr("aria-live", "polite").children(
              h.span.attr("class", "text-[2rem] font-semibold leading-9 tracking-tight tabular-nums text-foreground").children(
                model.hidden ? "$•••••••" : RollingNumber(h, { key: "wallet-balance", text: usd(model.balance) })
              ),
              h.span.attr("class", "text-xs text-muted-foreground").children("USD")
            ),
            h.p.attr("class", "mt-1 flex items-center gap-1.5 text-xs text-muted-foreground").children(
              Icon(h, range.change >= 0 ? ArrowUp : TrendingDown, { size: 12, className: SUCCESS_TEXT }),
              h.span.attr("class", cn("font-semibold", SUCCESS_TEXT)).children(`${range.change}%`),
              range.period
            )
          ),
          Button(h, { variant: "ghost", size: "icon-sm", className: "text-foreground" })
            .attr("aria-label", model.hidden ? "Show balance" : "Hide balance")
            .attr("aria-pressed", model.hidden ? "true" : "false")
            .on("click", Message.ToggledHidden())
            .children(Icon(h, model.hidden ? EyeOff : Eye, { size: 16 }))
        ),
        h.div.attr("role", "radiogroup").attr("aria-label", "Chart range").attr("class", "mt-5 flex items-center").children(
          RANGES.map((r) => {
            const on = r.id === model.range
            return h.button
              .key(r.id)
              .attr("type", "button")
              .attr("role", "radio")
              .attr("aria-checked", on ? "true" : "false")
              .attr(
                "class",
                cn(
                  "h-10 rounded-full px-5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "bg-background font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
                )
              )
              .on("click", Message.PickedRange({ range: r.id }))
              .children(r.label)
          })
        ),
        h.p.attr("class", "mt-3 text-sm text-muted-foreground").children(`Harbour Street balance, ${range.last}`),
        h.div.attr("class", "-mx-1 mt-1").children(
          AreaChart(h, {
            key: "wallet-card-chart",
            data,
            aspectRatio: "3.2 / 1",
            margin: { top: 8, right: 4, bottom: 34, left: 48 },
            children: [
              Grid({ horizontal: true, numTicksRows: 4 }),
              Area({ dataKey: "balance", fill: BLUE, stroke: BLUE, fillOpacity: 0.2 }),
              XAxis({ numTicks: 3 }),
              YAxis({ numTicks: 4, formatValue: (v: number) => compact(v + floor) }),
              ChartTooltip()
            ]
          }) as never
        ),
        h.div.attr("class", "mt-4 grid grid-cols-4 gap-2").children(
          ACTIONS.map((a) =>
            Button(h, {
              variant: "outline",
              className: cn(
                "h-16 flex-col gap-1.5 rounded-lg text-xs font-semibold",
                model.action === a.id && "border-ring bg-accent"
              )
            })
              .key(a.id)
              .attr("aria-expanded", model.action === a.id ? "true" : "false")
              .on("click", Message.OpenedAction({ id: a.id }))
              .children(Icon(h, a.icon, { size: 16 }), a.label)
          )
        ),
        action === undefined
          ? model.notice === ""
            ? ""
            : h.p.attr("class", cn("mt-3 text-sm", SUCCESS_TEXT)).attr("role", "status").children(model.notice)
          : h.form
            .attr("class", "mt-3 flex flex-col gap-2 rounded-lg border border-border bg-background p-3")
            .on("submit", Message.Confirmed(), { preventDefault: true })
            .children(
              h.label.attr("for", "wallet-card-amount").attr("class", "text-sm font-medium text-foreground").children(action.title),
              h.div.attr("class", "flex items-center gap-2").children(
                h.span.attr("class", "text-muted-foreground").attr("aria-hidden", "true").children("$"),
                Input(h, { className: "h-9 flex-1 text-base tabular-nums" })
                  .attr("id", "wallet-card-amount")
                  .attr("inputmode", "decimal")
                  .attr("autocomplete", "off")
                  .attr("placeholder", "0.00")
                  .attr("aria-invalid", tooMuch ? "true" : undefined)
                  .value(model.amount)
                  .on("input", ({ value }: { readonly value: string }) => Message.EditedAmount({ value })),
                Button(h, { variant: "ghost" }).on("click", Message.Cancelled()).children("Cancel"),
                Button(h, { disabled: !canConfirm }).attr("type", "submit").children("Confirm")
              ),
              tooMuch ? h.p.attr("class", "text-xs text-destructive-foreground").attr("role", "alert").children("That is more than the available balance.") : ""
            ),
        h.div.attr("class", "mt-6 flex items-center justify-between").children(
          h.h3.attr("class", "text-sm font-medium text-foreground").children("Recent activity"),
          Button(h, { variant: "ghost", size: "sm", className: "text-foreground" })
            .attr("aria-expanded", model.showAll ? "true" : "false")
            .on("click", Message.ToggledAll())
            .children(model.showAll ? "Show less" : "View all")
        ),
        h.ul.attr("class", "mt-3 flex flex-col").children(
          visible.map((a) =>
            h.li.key(`activity-${a.id}`).attr("class", "flex items-center gap-3 py-2").children(
              h.span.attr("class", cn("flex size-10 shrink-0 items-center justify-center rounded-full", KIND_TINT[a.kind])).children(
                Icon(h, iconFor(a.kind), { size: 16 })
              ),
              h.div.attr("class", "flex min-w-0 flex-1 flex-col").children(
                h.span.attr("class", "truncate text-sm font-medium text-foreground").children(a.name),
                h.span.attr("class", "text-xs text-muted-foreground").children(a.date)
              ),
              h.span.attr("class", cn("text-sm font-medium tabular-nums", a.amount > 0 ? SUCCESS_TEXT : "text-foreground")).children(RollingNumber(h, { key: `activity-amount-${a.id}`, text: signed(a.amount) }))
            )
          )
        )
      )
    )
  }
})
