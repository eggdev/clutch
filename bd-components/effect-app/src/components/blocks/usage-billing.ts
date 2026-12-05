// Usage and spend: spend against the budget with a projection, alert amounts
// you can edit, plan allowances that turn into an upgrade when they run short.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { curveLinear } from "d3-shape"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ProjectionLine } from "@/components/ui/charts/projection-line"
import { buildProjectionPath } from "@/components/ui/charts/projection-utils"
import { YAxis } from "@/components/ui/charts/y-axis"
import type { ChartChild } from "@/components/ui/charts/chart-context"
import { Check, Icon, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { DownloadIcon, MailIcon, MessageSquareIcon, MessageSquareTextIcon, Trash2Icon, TriangleAlertIcon } from "./_plans-icons"
import { RollingNumber } from "./_roll"

const DAY = 11
const DAYS = 30
const BUDGET = 600
const SPEND = [12, 45, 78, 98, 128, 156, 165, 176, 205, 236, 261]
const SPENT = SPEND[DAY - 1]!
const RATE = SPENT / DAY
const PROJECTED = Math.floor(RATE * DAYS)
const MAX_ALERTS = 5

const CHANNELS = [
  { id: "email", label: "Email", icon: MailIcon },
  { id: "chat", label: "Team chat", icon: MessageSquareIcon },
  { id: "text", label: "Text", icon: MessageSquareTextIcon }
] as const

interface PlanDef {
  readonly id: "practice" | "network"
  readonly name: string
  readonly price: number
  readonly texts: number
  readonly minutes: number
  readonly gb: number
  readonly over: { readonly texts: number; readonly minutes: number; readonly gb: number }
}
const PLANS: Record<"practice" | "network", PlanDef> = {
  practice: { id: "practice", name: "Practice", price: 199, texts: 2000, minutes: 500, gb: 100, over: { texts: 0.04, minutes: 0.1, gb: 0.25 } },
  network: { id: "network", name: "Network", price: 399, texts: 10000, minutes: 2500, gb: 500, over: { texts: 0.03, minutes: 0.08, gb: 0.2 } }
}
const USAGE = { texts: 1840, minutes: 512, gb: 61 }

const INVOICES = [
  { date: "Oct 31, 2026", amount: 571 },
  { date: "Sep 30, 2026", amount: 534 },
  { date: "Aug 31, 2026", amount: 488 }
]

const num = (n: number) => n.toLocaleString("en-US")
const usd0 = (n: number) => `$${num(Math.round(n))}`
const price = (n: number) => `$${n.toFixed(2)}`
/** The date a cumulative spend amount is reached at the current daily pace. */
const reachedOn = (amount: number) => {
  if (amount <= SPENT) return "Already passed this period."
  const day = Math.ceil(amount / RATE)
  return day > DAYS ? "Not reached this period at the current pace." : `Reached around Nov ${day} at the current pace.`
}

const Alert = Schema.Struct({ id: Schema.Number, amount: Schema.String, channels: Schema.Array(Schema.String) })
type Alert = typeof Alert.Type
const alertValue = (a: Alert) => Math.max(0, Number.parseInt(a.amount, 10) || 0)

const Message = UiSchema.TaggedEnum({
  Upgraded: {},
  Downgraded: {},
  EditedAlert: { id: Schema.Number, value: Schema.String },
  ToggledChannel: { id: Schema.Number, channel: Schema.String },
  RemovedAlert: { id: Schema.Number },
  AddedAlert: {},
  Downloaded: { date: Schema.String }
})

const ALERT_COLORS = ["var(--color-orange-400, oklch(0.75 0.183 55.9))", "var(--color-violet-400, oklch(0.702 0.183 293.5))"]
const METER_COLORS: Readonly<Record<string, string>> = {
  texts: "[&>div]:bg-green-400/80",
  minutes: "[&>div]:bg-pink-400",
  gb: "[&>div]:bg-orange-400"
}
const BUDGET_COLOR = "var(--color-pink-400, oklch(0.718 0.202 349.8))"

interface Threshold {
  readonly key: string
  readonly value: number
  readonly color: string
}

/** Dashed horizontal lines and their right-aligned labels, placed with the chart's y scale. */
const ThresholdLines = (thresholds: ReadonlyArray<Threshold>): ChartChild => ({
  kind: "ThresholdLines",
  layer: "post",
  render: (h, ctx) =>
    h.g.attr("aria-hidden", "true").children(
      thresholds.flatMap((t) => {
        const y = ctx.yScale(t.value)
        return [
          h.line.key(`line-${t.key}`).attrs({
            x1: "0",
            x2: String(ctx.innerWidth),
            y1: String(y),
            y2: String(y),
            stroke: t.color,
            "stroke-width": "1",
            "stroke-dasharray": "3,3"
          }),
          h.el("text")
            .key(`label-${t.key}`)
            .attrs({ x: String(ctx.innerWidth), y: String(y - 6), "text-anchor": "end", fill: t.color, "font-size": "11" })
            .children(usd0(t.value))
        ]
      })
    )
})

export const UsageBilling = Html.component({
  name: "UsageBillingBlock",
  model: Schema.Struct({
    plan: Schema.Literals(["practice", "network"]),
    alerts: Schema.Array(Alert),
    nextId: Schema.Number,
    notice: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    plan: "practice",
    alerts: [
      { id: 1, amount: "300", channels: ["email", "chat"] },
      { id: 2, amount: "480", channels: ["email", "chat"] },
      { id: 3, amount: "600", channels: ["email", "chat"] }
    ],
    nextId: 4,
    notice: ""
  }),
  update: {
    Upgraded: ($) => $.evolve({ plan: "network", notice: "You are on Network from the next invoice." }),
    Downgraded: ($) => $.evolve({ plan: "practice", notice: "" }),
    EditedAlert: ($, { id, value }) =>
      $.evolve({ alerts: $.model.alerts.map((a) => (a.id === id ? { ...a, amount: value.replace(/[^0-9]/g, "").slice(0, 5) } : a)) }),
    ToggledChannel: ($, { id, channel }) =>
      $.evolve({
        alerts: $.model.alerts.map((a) =>
          a.id === id
            ? { ...a, channels: a.channels.includes(channel) ? a.channels.filter((c) => c !== channel) : [...a.channels, channel] }
            : a
        )
      }),
    RemovedAlert: ($, { id }) => $.evolve({ alerts: $.model.alerts.filter((a) => a.id !== id) }),
    AddedAlert: ($) =>
      $.model.alerts.length >= MAX_ALERTS
        ? $.model
        : $.evolve({
          alerts: [...$.model.alerts, { id: $.model.nextId, amount: String(Math.round(BUDGET * 0.9)), channels: ["email"] }],
          nextId: $.model.nextId + 1
        }),
    Downloaded: ($, { date }) => $.evolve({ notice: `Invoice for ${date} is downloading.` })
  },
  view: (h, model) => {
    const plan = PLANS[model.plan]
    const sorted = [...model.alerts].sort((a, b) => alertValue(a) - alertValue(b))
    const firstAlert = sorted.find((a) => alertValue(a) > SPENT)
    const over = PROJECTED - BUDGET

    const thresholds: Threshold[] = [
      { key: "budget", value: BUDGET, color: BUDGET_COLOR },
      ...sorted.filter((a) => alertValue(a) > 0 && alertValue(a) !== BUDGET).map((a, i) => ({
        key: `alert-${a.id}`,
        value: alertValue(a),
        color: ALERT_COLORS[i % ALERT_COLORS.length]!
      }))
    ]
    const top = Math.max(PROJECTED, ...thresholds.map((t) => t.value))
    const yMax = Math.max(800, Math.ceil(top / 200) * 200)

    const start = new Date(2026, 10, 1)
    const data = SPEND.map((spend, i) => ({
      date: new Date(2026, 10, 1 + i),
      spend,
      // An invisible series that holds the y domain at the tallest line.
      cap: yMax / 1.1
    }))
    const projection = buildProjectionPath({
      sourceData: data,
      seriesKey: "spend",
      mode: "manual",
      points: [
        { date: new Date(2026, 10, DAY), value: SPENT },
        { date: new Date(2026, 10, DAYS), value: RATE * DAYS }
      ]
    })
    void start

    const stat = (label: string, value: string, caption: any, className = "") =>
      h.div.attr("class", "flex flex-col gap-1 px-5 py-4").children(
        h.span.attr("class", "text-sm text-muted-foreground").children(label),
        h.span.attr("class", "text-2xl font-semibold tabular-nums text-foreground").children(RollingNumber(h, { key: `stat-${label}`, text: value })),
        h.span.attr("class", cn("text-xs text-muted-foreground", className)).children(caption)
      )

    const meter = (
      label: string,
      used: number,
      limit: number,
      unit: string,
      overPrice: number,
      per: string,
      tone: "ok" | "near" | "over",
      id: string
    ) =>
      h.div.key(id).attr("class", "flex flex-col gap-2").children(
        h.p.attr("class", "text-sm font-medium text-foreground").children(label),
        h.p.attr("class", "text-sm text-foreground").children(
          `${num(used)} ${unit}`,
          h.span.attr("class", "text-muted-foreground").children(` of ${num(limit)} ${unit}`)
        ),
        Progress(h, {
          value: Math.min(100, Math.round((used / limit) * 100)),
          className: cn(
            "h-2",
            METER_COLORS[id] ?? "[&>div]:bg-green-400/80"
          )
        }).attr("aria-label", `${label}: ${num(used)} of ${num(limit)} ${unit}`),
        h.p.attr("class", "flex flex-wrap items-center gap-2 text-xs text-muted-foreground").children(
          tone === "ok"
            ? ""
            : Badge(h, { variant: "warning-light", size: "lg", className: "gap-1.5 bg-yellow-400/15 text-yellow-300" }).children(
              Icon(h, TriangleAlertIcon, { size: 12 }),
              tone === "over" ? "Over the limit" : "Near the limit"
            ),
          tone === "over" ? `${num(used - limit)} ${unit} over. Then ${price(overPrice)} a ${per}.` : `Then ${price(overPrice)} a ${per}`
        )
      )
    const tone = (used: number, limit: number) => (used >= limit ? "over" : used / limit >= 0.9 ? "near" : "ok")

    return Card(h, { className: "w-full" }).attr("aria-label", "Usage and spend").children(
      h.div.attr("class", "border-b border-border px-5 py-4").children(
        h.h2.attr("class", "text-base font-semibold text-foreground").children("Usage and spend"),
        h.p.attr("class", "mt-0.5 text-sm text-muted-foreground").children("Fernhill Physio Group, Nov 1 to Nov 30")
      ),
      h.div.attr("class", "grid grid-cols-3 divide-x divide-border border-b border-border").children(
        stat("Spent so far", usd0(SPENT), `Day ${DAY} of ${DAYS}`),
        stat("Projected for the period", usd0(PROJECTED), over > 0 ? `${usd0(over)} over budget` : "Within budget", over > 0 ? "text-orange-400" : ""),
        stat("Budget", usd0(BUDGET), "Resets Dec 1")
      ),
      h.div.attr("class", "grid grid-cols-[minmax(0,1fr)_19rem]").children(
        h.div.attr("class", "px-5 pb-4 pt-5").children(
          h.p.attr("class", "text-sm text-foreground").attr("aria-live", "polite").children(
            firstAlert === undefined
              ? "No alert is left to reach this period."
              : `At this pace you reach the ${usd0(alertValue(firstAlert))} alert around Nov ${Math.ceil(alertValue(firstAlert) / RATE)}.`
          ),
          h.div.attr("class", "mt-3").children(
            LineChart(h, {
              key: "usage-billing-chart",
              data,
              aspectRatio: "1.55 / 1",
              margin: { top: 8, right: 4, bottom: 4, left: 54 },
              children: [
                Grid({ horizontal: true, numTicksRows: yMax / 200 + 1, strokeDasharray: "0", fadeHorizontal: false }),
                Line({ dataKey: "cap", stroke: "transparent", strokeWidth: 0, showHighlight: false, fadeEdges: false }),
                ThresholdLines(thresholds),
                Line({ dataKey: "spend", stroke: "var(--color-blue-400, oklch(0.707 0.165 254.6))", curve: curveLinear, strokeWidth: 2, fadeEdges: false, showHighlight: false }),
                ProjectionLine({ data: projection, strokeDasharray: "2,3", showEndMarker: false, strokeWidth: 2, stroke: "var(--color-blue-400, oklch(0.707 0.165 254.6))" }),
                YAxis({ numTicks: yMax / 200 + 1, formatValue: usd0 })
              ]
            }) as never,
            h.div.attr("class", "mt-2 flex justify-between pl-[54px] pr-1 text-xs text-muted-foreground").attr("aria-hidden", "true").children(
              h.span.children("Nov 1"),
              h.span.children(`Today, Nov ${DAY}`),
              h.span.children("Nov 30")
            )
          )
        ),
        h.div.attr("class", "flex flex-col gap-5 border-l border-border px-5 py-5").children(
          h.div.attr("class", "flex flex-col gap-3 rounded-lg border border-border p-4").children(
            h.p.attr("class", "flex items-baseline justify-between text-sm").children(
              h.span.attr("class", "font-semibold text-foreground").children(`${plan.name} plan`),
              h.span.children(
                h.span.attr("class", "font-semibold text-foreground").children(RollingNumber(h, { key: "plan-price", text: usd0(plan.price) })),
                h.span.attr("class", "text-muted-foreground").children(" a month")
              )
            ),
            h.dl.attr("class", "grid grid-cols-[1fr_auto] gap-y-1.5 text-sm").children(
              h.dt.attr("class", "text-muted-foreground").children("Reminder texts"),
              h.dd.attr("class", "text-right text-foreground").children(`${num(plan.texts)} texts`),
              h.dt.attr("class", "text-muted-foreground").children("Video visit minutes"),
              h.dd.attr("class", "text-right text-foreground").children(`${num(plan.minutes)} min`),
              h.dt.attr("class", "text-muted-foreground").children("Patient files"),
              h.dd.attr("class", "text-right text-foreground").children(`${num(plan.gb)} GB`)
            ),
            model.plan === "practice"
              ? Button(h, { className: "w-full" }).on("click", Message.Upgraded()).children("Upgrade to Network")
              : Button(h, { variant: "secondary", className: "w-full" }).on("click", Message.Downgraded()).children("Switch back to Practice")
          ),
          meter("Reminder texts", USAGE.texts, plan.texts, "texts", plan.over.texts, "text", tone(USAGE.texts, plan.texts), "texts"),
          meter("Video visit minutes", USAGE.minutes, plan.minutes, "min", plan.over.minutes, "minute", tone(USAGE.minutes, plan.minutes), "minutes"),
          meter("Patient files", USAGE.gb, plan.gb, "GB", plan.over.gb, "GB", tone(USAGE.gb, plan.gb), "gb")
        )
      ),
      h.div.attr("class", "grid grid-cols-[minmax(0,1fr)_19rem] border-t border-border").children(
        h.div.attr("class", "px-5 py-5").children(
          h.h3.attr("class", "text-sm font-semibold text-foreground").children("Spend alerts"),
          h.p.attr("class", "mt-0.5 text-sm text-muted-foreground").children("We tell you when spend passes each amount."),
          h.ul.attr("class", "mt-4 flex flex-col gap-4").children(
            model.alerts.map((a) => {
              const value = alertValue(a)
              return h.li.key(`alert-${a.id}`).attr("class", "flex flex-col gap-2").children(
                h.div.attr("class", "flex items-center gap-2").children(
                  h.span.attr("class", "text-muted-foreground").attr("aria-hidden", "true").children("$"),
                  Input(h, { className: "h-9 w-[5.75rem] border-transparent bg-background text-base tabular-nums" })
                    .attr("aria-label", `Alert amount, ${usd0(value)}`)
                    .attr("inputmode", "numeric")
                    .attr("autocomplete", "off")
                    .value(a.amount)
                    .on("input", ({ value: v }: { readonly value: string }) => Message.EditedAlert({ id: a.id, value: v })),
                  h.div.attr("role", "group").attr("aria-label", "Send to").attr("class", "flex items-center gap-1").children(
                    CHANNELS.map((c) => {
                      const on = a.channels.includes(c.id)
                      return Button(h, { variant: on ? "secondary" : "ghost", size: "sm", className: cn("gap-1.5 px-2", on ? "text-foreground" : "text-foreground") })
                        .key(`${a.id}-${c.id}`)
                        .attr("aria-pressed", on ? "true" : "false")
                        .on("click", Message.ToggledChannel({ id: a.id, channel: c.id }))
                        .children(Icon(h, c.icon, { size: 14 }), c.label)
                    })
                  ),
                  h.span.attr("class", "flex-1"),
                  Button(h, { variant: "ghost", size: "icon-sm", className: "text-foreground" })
                    .attr("aria-label", `Remove the ${usd0(value)} alert`)
                    .on("click", Message.RemovedAlert({ id: a.id }))
                    .children(Icon(h, Trash2Icon, { size: 14 }))
                ),
                h.p.attr("class", "text-xs text-muted-foreground").children(
                  `${Math.round((value / BUDGET) * 100)}% of the budget. ${reachedOn(value)}`
                )
              )
            })
          ),
          Button(h, { variant: "ghost", size: "sm", className: "mt-3 -ml-2 gap-2 text-foreground", disabled: model.alerts.length >= MAX_ALERTS })
            .on("click", Message.AddedAlert())
            .children(Icon(h, Plus, { size: 14 }), "Add an alert")
        ),
        h.div.attr("class", "border-l border-border px-5 py-5").children(
          h.h3.attr("class", "text-sm font-semibold text-foreground").children("Past invoices"),
          h.ul.attr("class", "mt-3 flex flex-col").children(
            INVOICES.map((inv) =>
              h.li.key(inv.date).attr("class", "flex items-center gap-3 py-2").children(
                h.div.attr("class", "flex min-w-0 flex-1 flex-col").children(
                  h.span.attr("class", "text-sm font-medium text-foreground").children(inv.date),
                  h.span.attr("class", "text-xs text-muted-foreground").children(`${plan.name === "Network" ? "Practice" : plan.name}, usage`)
                ),
                h.div.attr("class", "flex flex-col items-end").children(
                  h.span.attr("class", "text-sm font-medium tabular-nums text-foreground").children(RollingNumber(h, { key: `invoice-amount-${inv.date}`, text: usd0(inv.amount) })),
                  h.span.attr("class", "flex items-center gap-1 text-xs text-green-400/80").children(
                    Icon(h, Check, { size: 12 }),
                    "Paid"
                  )
                ),
                Button(h, { variant: "ghost", size: "icon-sm", className: "text-foreground" })
                  .attr("aria-label", `Download invoice, ${inv.date}`)
                  .on("click", Message.Downloaded({ date: inv.date }))
                  .children(Icon(h, DownloadIcon, { size: 14 }))
              )
            )
          ),
          h.p.attr("class", "mt-2 min-h-4 text-xs text-muted-foreground").attr("role", "status").children(model.notice)
        )
      )
    )
  }
})
