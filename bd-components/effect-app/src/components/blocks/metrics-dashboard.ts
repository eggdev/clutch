// Metrics dashboard: pick a range and a figure, read its trend against the
// period before, and see where it came from. The figure tiles on the left
// choose the chart; the lists underneath always split bookings.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { LineSparkline } from "@/components/ui/charts/sparkline"
import { Switch } from "@/components/ui/switch"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  addDays,
  BLUE,
  dailySeries,
  DeltaBadge,
  DownloadIcon,
  fitWindows,
  fmtInt,
  fmtMonthDay,
  fmtOne,
  fmtWeekdayMonthDay,
  MetricCard,
  MetricHeader,
  pctChange,
  RangePicker,
  sparkDomain,
  TODAY,
  TrendChart
} from "./_metrics"
import { RollingNumber } from "./_roll"

type RangeId = "7" | "30" | "90"

const ranges: ReadonlyArray<{ readonly value: RangeId; readonly label: string; readonly days: number }> = [
  { value: "7", label: "7 days", days: 7 },
  { value: "30", label: "30 days", days: 30 },
  { value: "90", label: "90 days", days: 90 }
]

interface Metric {
  readonly id: string
  readonly label: string
  readonly noun: string
  readonly unit: string
  /** Counts add up over a range; a rate averages. */
  readonly agg: "sum" | "mean"
  /** Which direction is good news. */
  readonly good: "up" | "down"
  /** Every day, oldest first: 90 days before the longest range, then the range. */
  readonly days: ReadonlyArray<number>
}

const HISTORY = 180

const build = (
  seed: number,
  base: number,
  trend: number,
  noise: number,
  totals: { current: number; before: number }
): ReadonlyArray<number> =>
  fitWindows(dailySeries({ seed, length: HISTORY, end: TODAY, base, trend, noise }), 30, totals)

const metrics: ReadonlyArray<Metric> = [
  {
    id: "bookings",
    label: "Bookings",
    noun: "Bookings",
    unit: "",
    agg: "sum",
    good: "up",
    days: build(11, 175, 0.34, 0.1, { current: 5661, before: 5661 / 1.081 })
  },
  {
    id: "patients",
    label: "New patients",
    noun: "New patients",
    unit: "",
    agg: "sum",
    good: "up",
    days: build(23, 33, 0.28, 0.12, { current: 1082, before: 1082 / 1.07 })
  },
  {
    id: "noshows",
    label: "No-shows",
    noun: "No-shows",
    unit: "",
    agg: "sum",
    good: "down",
    days: build(37, 9.5, -0.1, 0.22, { current: 276, before: 276 / 0.928 })
  },
  {
    id: "wait",
    label: "Average wait",
    noun: "Average wait",
    unit: "min",
    agg: "mean",
    good: "down",
    days: build(41, 8.6, -0.08, 0.1, { current: 8.4 * 30, before: (8.4 * 30) / 0.936 })
  }
]

/** Split of bookings, as shares of the range's total. */
const clinics = [
  { name: "Harbour Street", share: 0.3 },
  { name: "Mill Lane", share: 0.25 },
  { name: "Northgate", share: 0.2 },
  { name: "Orchard Road", share: 0.15 },
  { name: "The Quay", share: 0.1 }
] as const

const channels = [
  { name: "Booking page", share: 0.52 },
  { name: "Phone", share: 0.24 },
  { name: "Front desk", share: 0.13 },
  { name: "Reminder link", share: 0.07 },
  { name: "Sent by a doctor", share: 0.04 }
] as const

const sum = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0)

interface Window {
  readonly days: number
  /** Dates of the range, oldest first. */
  readonly dates: ReadonlyArray<Date>
  readonly current: ReadonlyArray<number>
  readonly before: ReadonlyArray<number>
  readonly total: number
  readonly totalBefore: number
  readonly pct: number
}

const windowOf = (metric: Metric, days: number): Window => {
  const n = metric.days.length
  const current = metric.days.slice(n - days)
  const before = metric.days.slice(n - 2 * days, n - days)
  const agg = (xs: ReadonlyArray<number>) => (metric.agg === "sum" ? sum(xs) : sum(xs) / xs.length)
  const total = agg(current)
  const totalBefore = agg(before)
  return {
    days,
    dates: current.map((_, i) => addDays(TODAY, i - (days - 1))),
    current,
    before,
    total,
    totalBefore,
    pct: pctChange(total, totalBefore)
  }
}

const formatTotal = (metric: Metric, value: number) => (metric.agg === "sum" ? fmtInt(value) : fmtOne(value))

const Message = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  PickedMetric: { index: Schema.Number },
  ToggledCompare: { on: Schema.Boolean }
})

const csvHref = (metric: Metric, w: Window) => {
  const rows = ["date,current,period_before", ...w.dates.map((d, i) => `${d.toISOString().slice(0, 10)},${w.current[i]!.toFixed(1)},${w.before[i]!.toFixed(1)}`)]
  return `data:text/csv;charset=utf-8,${encodeURIComponent(rows.join("\n"))}`
}

export const MetricsDashboard = Html.component({
  name: "MetricsDashboard",
  model: Schema.Struct({ range: Schema.String, metric: Schema.Number, compare: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ range: "30", metric: 0, compare: true }),
  update: {
    PickedRange: ($, { range }) => $.evolve({ range }),
    PickedMetric: ($, { index }) => $.evolve({ metric: index }),
    ToggledCompare: ($, { on }) => $.evolve({ compare: on })
  },
  view: (h, model) => {
    const range = ranges.find((r) => r.value === model.range) ?? ranges[1]!
    const metric = metrics[model.metric] ?? metrics[0]!
    const w = windowOf(metric, range.days)
    const bookings = windowOf(metrics[0]!, range.days)
    const first = w.dates[0]!
    const peak = w.current.reduce((best, v, i) => (v > w.current[best]! ? i : best), 0)

    const money = (v: number) => (metric.agg === "sum" ? fmtInt(v) : fmtOne(v))
    const valueLabel = (v: number) => `${money(v)}${metric.unit === "" ? "" : ` ${metric.unit}`}`

    return MetricCard(h).attr("aria-labelledby", "metrics-dashboard-title").children(
      MetricHeader(
        h,
        { id: "metrics-dashboard-title", title: "Fernhill clinics", subtitle: `${fmtMonthDay(first)} to ${fmtMonthDay(TODAY)}` },
        RangePicker(h, {
          key: "metrics-dashboard-range",
          label: "Range",
          options: ranges,
          value: model.range,
          onChange: (range) => Message.PickedRange({ range })
        }),
        Button(h, {
          variant: "outline",
          size: "default",
          element: h.a.attr("href", csvHref(metric, w)).attr("download", `fernhill-${metric.id}.csv`)
        }).children(Icon(h, DownloadIcon, { className: "size-3.5" }), "Download data")
      ),
      h.div.attr("class", "grid grid-cols-[17rem_1fr] border-b border-border").children(
        h.div
          .attr("class", "flex flex-col border-r border-border")
          .attr("role", "group")
          .attr("aria-label", "Figure")
          .children(
            ...metrics.map((m, i) => {
              const win = windowOf(m, range.days)
              const on = i === model.metric
              return h.button
                .key(m.id)
                .attr("type", "button")
                .attr("aria-pressed", on ? "true" : "false")
                .attr(
                  "class",
                  cn(
                    "relative flex items-center justify-between gap-3 border-b border-border px-5 py-4 text-left transition-colors last:border-b-0",
                    "outline-none hover:bg-accent/40 focus-visible:bg-accent/40 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60",
                    on && "bg-background/40"
                  )
                )
                .on("click", Message.PickedMetric({ index: i }))
                .children(
                  on ? h.span.key("mark").attr("class", "absolute inset-y-0 left-0 w-0.5 bg-blue-400").attr("aria-hidden", "true") : null,
                  h.span
                    .key("text")
                    .attr("class", "flex flex-col")
                    .children(
                      h.span.attr("class", "text-sm text-muted-foreground").children(m.label),
                      h.span
                        .attr("class", "mt-1 flex items-baseline gap-1.5 text-2xl font-semibold leading-8 text-foreground")
                        .children(
                          RollingNumber(h, { key: `${m.id}-value`, text: formatTotal(m, win.total) }),
                          m.unit === "" ? null : h.span.attr("class", "text-2xl font-semibold").children(m.unit)
                        ),
                      DeltaBadge(h, { pct: win.pct, good: m.good, className: "mt-1" })
                    ),
                  h.span
                    .key("spark")
                    .attr("class", "w-20 shrink-0")
                    .attr("aria-hidden", "true")
                    .children(
                      LineSparkline(h as any, {
                        key: `metrics-dashboard-spark-${m.id}`,
                        data: win.current.map((v) => ({ v })),
                        dataKey: "v",
                        height: 32,
                        color: on ? BLUE : "color-mix(in oklch, var(--muted-foreground) 90%, transparent)",
                        strokeWidth: 1.5,
                        yDomain: sparkDomain(win.current),
                        interactive: false,
                        animate: false,
                        dataTransitionDuration: 0
                      } as any) as any
                    )
                )
            })
          ),
        h.div
          .attr("class", "flex min-w-0 flex-col px-5 pt-5 pb-4")
          .children(
            h.div
              .attr("class", "flex items-center justify-between gap-4")
              .children(
                h.h3.attr("class", "text-sm font-medium text-foreground").children(`${metric.noun} by day`),
                h.label
                  .attr("class", "flex cursor-pointer items-center gap-3 text-sm text-muted-foreground")
                  .children(
                    `Compare with the ${range.days} days before`,
                    Switch(h, {
                      key: "metrics-dashboard-compare",
                      checked: model.compare,
                      onCheckedChange: (on) => Message.ToggledCompare({ on }),
                      attrs: { "aria-label": `Compare with the ${range.days} days before` }
                    })
                  )
              ),
            h.p
              .attr("class", "mt-4 text-sm text-muted-foreground")
              .attr("aria-live", "polite")
              .children(`${metric.noun} peaked on ${fmtWeekdayMonthDay(w.dates[peak]!)}.`),
            h.div
              .attr("class", "mt-1")
              .children(
                TrendChart(h, {
                  key: "metrics-dashboard-chart",
                  className: "h-[22.25rem]",
                  dates: w.dates,
                  current: w.current,
                  before: model.compare ? w.before : null,
                  noun: metric.noun,
                  beforeLabel: `${range.days} days before`,
                  format: money,
                  formatValue: valueLabel
                }) as never
              )
          )
      ),
      h.div
        .attr("class", "grid grid-cols-2 gap-8 px-5 py-5")
        .children(
          splitList(h, "Busiest clinics", clinics, bookings.total),
          splitList(h, "How patients booked", channels, bookings.total)
        )
    )
  }
})

const splitList = (
  h: Html.H<any>,
  title: string,
  items: ReadonlyArray<{ readonly name: string; readonly share: number }>,
  total: number
) =>
  h.section
    .key(title)
    .attr("aria-label", title)
    .children(
      h.h3.attr("class", "text-sm font-medium text-foreground").children(title),
      h.ul
        .attr("class", "mt-3 flex flex-col")
        .children(
          ...items.map((item) =>
            h.li
              .key(item.name)
              .attr("class", "flex h-10 items-center justify-between gap-4 px-3 text-sm")
              .children(
                h.span.attr("class", "text-foreground").children(item.name),
                h.span.attr("class", "tabular-nums text-muted-foreground").children(
                  h.span.attr("class", "sr-only").children("Bookings: "),
                  fmtInt(total * item.share)
                )
              )
          )
        )
    )
