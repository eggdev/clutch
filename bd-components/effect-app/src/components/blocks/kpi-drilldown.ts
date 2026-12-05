// KPI drilldown: four figures as tiles; open one in place to see its trend
// against the period before and its split by clinic.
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
  CloseIcon,
  dailySeries,
  DeltaBadge,
  ExpandIcon,
  fitWindows,
  fmtInt,
  fmtMonthDay,
  fmtWeekdayMonthDay,
  MetricCard,
  MetricHeader,
  pctChange,
  RangePicker,
  rng,
  TODAY,
  TrendChart
} from "./_metrics"
import { RollingNumber } from "./_roll"

const ranges = [
  { value: "7", label: "7 days", days: 7 },
  { value: "30", label: "30 days", days: 30 },
  { value: "90", label: "90 days", days: 90 }
] as const

interface Kpi {
  readonly id: string
  readonly label: string
  readonly good: "up" | "down"
  readonly days: ReadonlyArray<number>
}

const HISTORY = 180

const series = (seed: number, base: number, trend: number, current: number, before: number) =>
  fitWindows(dailySeries({ seed, length: HISTORY, end: TODAY, base, trend, noise: 0.09 }), 30, { current, before })

const kpis: ReadonlyArray<Kpi> = [
  { id: "bookings", label: "Bookings", good: "up", days: series(5, 180, 0.2, 5455, 5455 / 1.058) },
  { id: "patients", label: "New patients", good: "up", days: series(8, 32, 0.26, 966, 966 / 1.076) },
  { id: "cancellations", label: "Cancellations", good: "down", days: series(13, 20, 0.12, 613, 613 / 1.03) },
  { id: "noshows", label: "No-shows", good: "down", days: series(21, 9.4, -0.06, 279, 279 / 0.921) }
]

const clinics = [
  { name: "Harbour Street", share: 0.31 },
  { name: "Mill Lane", share: 0.24 },
  { name: "Northgate", share: 0.2 },
  { name: "Orchard Road", share: 0.15 },
  { name: "The Quay", share: 0.1 }
] as const

const tight = (xs: ReadonlyArray<number>): [number, number] => {
  const lo = Math.min(...xs)
  const hi = Math.max(...xs)
  const span = Math.max(hi - lo, 1)
  return [lo - span * 0.25, hi + span * 0.25]
}

const sum = (xs: ReadonlyArray<number>) => xs.reduce((a, b) => a + b, 0)

const windowOf = (k: Kpi, days: number) => {
  const n = k.days.length
  const current = k.days.slice(n - days)
  const before = k.days.slice(n - 2 * days, n - days)
  const total = Math.round(sum(current))
  const totalBefore = Math.round(sum(before))
  return {
    dates: current.map((_, i) => addDays(TODAY, i - (days - 1))),
    current,
    before,
    total,
    totalBefore,
    pct: pctChange(total, totalBefore)
  }
}

/** A clinic's count this period and before: its share moves a little from one period to the next. */
const splitByClinic = (k: Kpi, total: number, totalBefore: number) => {
  const next = rng(k.id.length * 131 + 7)
  const drift = clinics.map(() => 0.9 + next() * 0.22)
  const beforeShares = clinics.map((c, i) => c.share / drift[i]!)
  const norm = sum(beforeShares)
  const now = clinics.map((c) => Math.round(c.share * total))
  now[now.length - 1] = total - sum(now.slice(0, -1))
  const was = beforeShares.map((s) => Math.round((s / norm) * totalBefore))
  was[was.length - 1] = totalBefore - sum(was.slice(0, -1))
  return clinics.map((c, i) => ({ name: c.name, share: c.share, now: now[i]!, was: was[i]! }))
}

const Message = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  ToggledBefore: { on: Schema.Boolean },
  Opened: { index: Schema.Number },
  Closed: {}
})

/** Both views are this tall, so opening a tile does not move what is below. */
const PANEL = "h-[48.5rem]"

export const KpiDrilldown = Html.component({
  name: "KpiDrilldown",
  model: Schema.Struct({ range: Schema.String, before: Schema.Boolean, open: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ range: "30", before: true, open: null }),
  update: {
    PickedRange: ($, { range }) => $.evolve({ range }),
    ToggledBefore: ($, { on }) => $.evolve({ before: on }),
    Opened: ($, { index }) => $.evolve({ open: index }),
    Closed: ($) => $.evolve({ open: null })
  },
  view: (h, model) => {
    const range = ranges.find((r) => r.value === model.range) ?? ranges[1]!
    const first = addDays(TODAY, -(range.days - 1))
    const openKpi = model.open === null ? null : kpis[model.open]!

    return MetricCard(h).attr("aria-labelledby", "kpi-drilldown-title").children(
      MetricHeader(
        h,
        { id: "kpi-drilldown-title", title: "Clinic activity", subtitle: `${fmtMonthDay(first)} to ${fmtMonthDay(TODAY)}, five clinics` },
        h.label
          .attr("class", "mr-2 flex cursor-pointer items-center gap-3 text-sm text-muted-foreground")
          .children(
            "Show period before",
            Switch(h, {
              key: "kpi-drilldown-before",
              checked: model.before,
              onCheckedChange: (on) => Message.ToggledBefore({ on }),
              attrs: { "aria-label": "Show period before" }
            })
          ),
        RangePicker(h, {
          key: "kpi-drilldown-range",
          label: "Range",
          options: ranges,
          value: model.range,
          onChange: (value) => Message.PickedRange({ range: value })
        })
      ),
      openKpi === null || model.open === null
        ? h.div
            .key("tiles")
            .attr("class", cn("grid grid-cols-2 grid-rows-2", PANEL))
            .children(
              ...kpis.map((k, i) => {
                const w = windowOf(k, range.days)
                return h.button
                  .key(k.id)
                  .attr("type", "button")
                  .attr(
                    "class",
                    cn(
                      "group relative flex flex-col items-stretch px-5 py-5 text-left outline-none transition-colors",
                      "border-border hover:bg-accent/20 focus-visible:bg-accent/20 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/60",
                      i % 2 === 0 && "border-r",
                      i < 2 && "border-b"
                    )
                  )
                  .on("click", Message.Opened({ index: i }))
                  .children(
                    h.span
                      .key("top")
                      .attr("class", "flex items-start justify-between text-sm text-muted-foreground")
                      .children(
                        k.label,
                        Icon(h, ExpandIcon, { className: "size-3.5 text-muted-foreground transition-colors group-hover:text-foreground" })
                      ),
                    h.span
                      .key("value")
                      .attr("class", "mt-3 text-[2rem] font-semibold leading-9 text-foreground")
                      .children(RollingNumber(h, { key: `${k.id}-value`, text: fmtInt(w.total) })),
                    h.span
                      .key("delta")
                      .attr("class", "mt-1 flex items-center gap-2 text-xs text-muted-foreground")
                      .children(DeltaBadge(h, { pct: w.pct, good: k.good }), "vs before"),
                    h.span
                      .key("spark")
                      .attr(
                        "class",
                        "mt-4 block text-muted-foreground [&_path]:transition-colors group-hover:[&_path]:stroke-blue-400 group-focus-visible:[&_path]:stroke-blue-400"
                      )
                      .attr("aria-hidden", "true")
                      .children(
                        LineSparkline(h as any, {
                          key: `kpi-drilldown-spark-${k.id}`,
                          data: w.current.map((v) => ({ v })),
                          dataKey: "v",
                          height: 44,
                          color: "color-mix(in oklch, var(--muted-foreground) 90%, transparent)",
                          strokeWidth: 1.25,
                          yDomain: tight(w.current),
                          interactive: false,
                          animate: false,
                          curve: "linear",
                          dataTransitionDuration: 0
                        } as any) as any
                      ),
                    h.span.key("hint").attr("class", "sr-only").children("Open the detail view")
                  )
              })
            )
        : detail(h, model, range, openKpi)
    )
  }
})

const detail = (h: Html.H<any>, model: { readonly before: boolean }, range: (typeof ranges)[number], k: Kpi) => {
  const w = windowOf(k, range.days)
  const peak = w.current.reduce((best, v, i) => (v > w.current[best]! ? i : best), 0)
  const rows = splitByClinic(k, w.total, w.totalBefore)
  const maxShare = Math.max(...rows.map((r) => r.share))
  return h.div
    .key("detail")
    .attr("class", cn("flex flex-col px-5 pt-5 pb-5", PANEL))
    .on("keydown", ({ key }: { readonly key: string }) => (key === "Escape" ? Message.Closed() : undefined), { preventDefault: false })
    .children(
      h.div
        .attr("class", "flex items-start justify-between gap-4")
        .children(
          h.div.children(
            h.p.attr("class", "text-sm text-muted-foreground").children(k.label),
            h.p
              .attr("class", "mt-3 text-[2rem] font-semibold leading-9 text-foreground")
              .children(RollingNumber(h, { key: "kpi-detail-value", text: fmtInt(w.total) })),
            h.p
              .attr("class", "mt-1 flex items-center gap-2 text-xs text-muted-foreground")
              .children(DeltaBadge(h, { pct: w.pct, good: k.good }), `vs ${fmtInt(w.totalBefore)} before`)
          ),
          Button(h, { variant: "outline" })
            .attr("autofocus", "")
            .on("click", Message.Closed())
            .children(Icon(h, CloseIcon, { className: "size-3.5" }), "Close")
        ),
      h.p.attr("class", "mt-6 text-sm text-muted-foreground").attr("aria-live", "polite").children(`${k.label} peaked on ${fmtWeekdayMonthDay(w.dates[peak]!)}.`),
      TrendChart(h, {
        key: "kpi-drilldown-chart",
        className: "mt-1 h-[13.5rem] shrink-0",
        dates: w.dates,
        current: w.current,
        before: model.before ? w.before : null,
        noun: k.label,
        beforeLabel: `${range.days} days before`,
        format: fmtInt
      }) as never,
      h.div
        .attr("class", "mt-4 border-t border-border pt-5")
        .children(
          h.h3.attr("class", "text-sm font-medium text-foreground").children(`${k.label} by clinic`),
          h.table
            .attr("class", "mt-2 w-full text-sm")
            .children(
              h.thead.children(
                h.tr
                  .attr("class", "text-muted-foreground")
                  .children(
                    h.th.attr("class", "h-10 py-2 text-left font-normal").attr("scope", "col").children("Clinic"),
                    h.th.attr("class", "h-10 py-2 text-right font-normal").attr("scope", "col").children("This period"),
                    h.th.attr("class", "h-10 py-2 text-right font-normal").attr("scope", "col").children("Period before"),
                    h.th.attr("class", "h-10 py-2 pl-8 text-left font-normal").attr("scope", "col").children("Change"),
                    h.th.attr("class", "h-10 w-[17rem] py-2 text-left font-normal").attr("scope", "col").children("Share of total")
                  )
              ),
              h.tbody.children(
                ...rows.map((r) => tableRow(h, r.name, r.now, r.was, k, r.share, false, maxShare)),
                tableRow(h, "All clinics", w.total, w.totalBefore, k, null, true, maxShare)
              )
            )
        )
    )
}

const tableRow = (
  h: Html.H<any>,
  name: string,
  now: number,
  was: number,
  k: Kpi,
  share: number | null,
  total: boolean,
  maxShare: number
) =>
  h.tr
    .key(name)
    .attr("class", cn("h-10 border-t border-border", total && "font-medium"))
    .children(
      h.th.attr("scope", "row").attr("class", cn("py-2 text-left", total ? "font-medium text-foreground" : "font-normal text-foreground")).children(name),
      h.td.attr("class", "py-2 text-right tabular-nums text-foreground").children(fmtInt(now)),
      h.td.attr("class", "py-2 text-right tabular-nums text-muted-foreground").children(fmtInt(was)),
      h.td.attr("class", "py-2 pl-8 text-left").children(DeltaBadge(h, { pct: pctChange(now, was), good: k.good })),
      h.td
        .attr("class", "py-2")
        .children(
          h.div
            .attr("class", "flex items-center gap-3")
            .children(
              h.div
                .attr("class", "h-1.5 flex-1")
                .children(
                  share === null
                    ? null
                    : h.div.attr("class", "h-full rounded-full bg-blue-400").style({ width: `${(share / maxShare) * 100}%` })
                ),
              h.span.attr("class", "w-14 text-right tabular-nums text-muted-foreground").children(`${((share ?? 1) * 100).toFixed(1)}%`)
            )
        )
    )

