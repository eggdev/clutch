// Metric explorer: a weekly chart you can scrub, and pin one week so every
// other week reads as a difference from it.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Grid } from "@/components/ui/charts/grid"
import { LineChart } from "@/components/ui/charts/line-chart"
import { Line } from "@/components/ui/charts/line"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import type { AnyH, ChartChild } from "@/components/ui/charts/chart-context"
import { curveLinear } from "@/components/ui/charts/visx-shapes"
import { cn } from "@/lib/utils"
import {
  addDays,
  BLUE,
  type BridgeEvent,
  ChartBridge,
  evenTicks,
  fitDomain,
  fmtInt,
  fmtMonthDay,
  fmtPct,
  fmtSignedInt,
  fmtSignedPct,
  MetricCard,
  MetricHeader,
  MINUS,
  pctChange,
  RangePicker,
  rng,
  TipPanel,
  TODAY,
  XLabels,
  YLabels
} from "./_metrics"
import { RollingNumber } from "./_roll"

const WEEKS = 52
/** The last week starts on the Sunday before `TODAY`. */
const LAST_WEEK = addDays(TODAY, -6)

const ranges = [
  { value: "12", label: "12 weeks" },
  { value: "26", label: "26 weeks" },
  { value: "52", label: "52 weeks" }
] as const

/** A walk that drifts from `from` to `to`, with the week-to-week wobble of a small clinic group. */
const walk = (seed: number, from: number, to: number, wobble: number): ReadonlyArray<number> => {
  const next = rng(seed)
  let carry = 0
  const raw = Array.from({ length: WEEKS }, (_, i) => {
    carry = carry * 0.45 + (next() - 0.5) * 2 * wobble
    return from + ((to - from) * i) / (WEEKS - 1) + carry * (to - from)
  })
  // End exactly on `to`.
  const shift = to - raw[WEEKS - 1]!
  return raw.map((v, i) => v + (shift * i) / (WEEKS - 1))
}

const bookings = walk(41, 930, 1388, 0.06).map(Math.round)
const patients = walk(43, 168, 236, 0.07).map(Math.round)
const noShows = walk(47, 82, 66, 0.08).map(Math.round)
const noShowRate = noShows.map((n, i) => (n / bookings[i]!) * 100)

interface Metric {
  readonly id: string
  readonly label: string
  readonly title: string
  readonly values: ReadonlyArray<number>
  readonly format: (n: number) => string
  /** A change from the pinned week: `+12` or `+0.4 pts`. */
  readonly diff: (n: number) => string
  /** Whether a rise is good news. */
  readonly goodWhenUp: boolean
  /** Percent change makes no sense for a rate that is already a percent. */
  readonly showPct: boolean
}

const metrics: ReadonlyArray<Metric> = [
  { id: "bookings", label: "Bookings", title: "Bookings by week", values: bookings, format: fmtInt, diff: fmtSignedInt, goodWhenUp: true, showPct: true },
  { id: "patients", label: "New patients", title: "New patients by week", values: patients, format: fmtInt, diff: fmtSignedInt, goodWhenUp: true, showPct: true },
  { id: "noshows", label: "No-shows", title: "No-shows by week", values: noShows, format: fmtInt, diff: fmtSignedInt, goodWhenUp: false, showPct: true },
  {
    id: "rate",
    label: "No-show rate",
    title: "No-show rate by week",
    values: noShowRate,
    format: (n) => fmtPct(n, 1),
    diff: (n) => `${n < 0 ? MINUS : "+"}${Math.abs(n).toFixed(1)} pts`,
    goodWhenUp: false,
    showPct: false
  }
]

const weekStart = (abs: number) => addDays(LAST_WEEK, -7 * (WEEKS - 1 - abs))

const Message = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  PickedMetric: { metric: Schema.String },
  /** `index` is a week of the shown window; `-1` is none. */
  Hovered: { index: Schema.Number },
  Activated: { index: Schema.Number },
  Unpinned: {}
})

const colorFor = (good: boolean) => (good ? "oklch(0.8 0.13 152)" : "oklch(0.8 0.12 45)")

/** The pin on the chart: a dashed level, a diamond, and the gap to the hovered week. */
const PinMarker = (pin: number | null, latest: number): ChartChild => ({
  kind: "PinMarker",
  layer: "post",
  render: (h: AnyH, ctx) => {
    const at = (i: number) => {
      const row = ctx.data[i]
      return row === undefined ? null : { x: ctx.xScale(ctx.xAccessor(row)) ?? 0, y: ctx.yScale(row.t as number) ?? 0, v: row.v as number }
    }
    const end = at(latest)
    const pinned = pin === null ? null : at(pin)
    const hoverIndex = ctx.tooltipData?.index ?? null
    const hovered = hoverIndex === null ? null : at(hoverIndex)
    return h.g
      .key("pin-marker")
      .attr("pointer-events", "none")
      .children(
        pinned === null
          ? null
          : h.line
              .key("pin-level")
              .attrs({
                x1: "0",
                x2: String(ctx.innerWidth),
                y1: String(pinned.y),
                y2: String(pinned.y),
                stroke: "var(--foreground)",
                "stroke-opacity": "0.55",
                "stroke-width": "1",
                "stroke-dasharray": "4 4"
              }),
        pinned === null || hovered === null || hoverIndex === pin
          ? null
          : h.line
              .key("pin-gap")
              .attrs({
                x1: String(hovered.x),
                x2: String(hovered.x),
                y1: String(hovered.y),
                y2: String(pinned.y),
                stroke: "var(--foreground)",
                "stroke-opacity": "0.6",
                "stroke-width": "2"
              }),
        pinned === null
          ? null
          : h.path
              .key("pin-diamond")
              .attrs({
                d: `M ${pinned.x} ${pinned.y - 6} L ${pinned.x + 6} ${pinned.y} L ${pinned.x} ${pinned.y + 6} L ${pinned.x - 6} ${pinned.y} Z`,
                fill: "var(--foreground)",
                stroke: "var(--card)",
                "stroke-width": "1.5"
              }),
        end === null || hoverIndex !== null
          ? null
          : h.circle.key("latest-dot").attrs({ cx: String(end.x), cy: String(end.y), r: "4", fill: BLUE })
      )
  }
})

export const MetricExplorer = Html.component({
  name: "MetricExplorer",
  model: Schema.Struct({
    range: Schema.String,
    metric: Schema.String,
    /** Absolute week (0 to 51), or -1 for none. */
    pinned: Schema.Number,
    /** Absolute week under the pointer or focus, or -1. */
    hovered: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ range: "26", metric: "bookings", pinned: -1, hovered: -1 }),
  update: {
    PickedRange: ($, { range }) => $.evolve({ range, hovered: -1 }),
    PickedMetric: ($, { metric }) => $.evolve({ metric, hovered: -1 }),
    Hovered: ($, { index }) => {
      const count = Number($.model.range)
      return $.evolve({ hovered: index < 0 ? -1 : index + (WEEKS - count) })
    },
    Activated: ($, { index }) => {
      const abs = index + (WEEKS - Number($.model.range))
      return $.evolve({ pinned: $.model.pinned === abs ? -1 : abs })
    },
    Unpinned: ($) => $.evolve({ pinned: -1 })
  },
  view: (h, model) => {
    const count = Number(model.range)
    const offset = WEEKS - count
    const metric = metrics.find((m) => m.id === model.metric) ?? metrics[0]!
    const window = metric.values.slice(offset)
    const lo = Math.min(...window)
    const hi = Math.max(...window)
    const fit = fitDomain(lo, hi)
    const rows = window.map((v, i) => ({ date: weekStart(offset + i), v, t: fit.to(v) }))
    const ticks = evenTicks(lo, hi, 4)
    const last = count - 1
    const mid = Math.floor(last / 2)

    const pin = model.pinned >= offset ? model.pinned - offset : null
    const pinValue = pin === null ? null : window[pin]!
    const shown = model.hovered >= offset ? model.hovered - offset : last
    const shownValue = window[shown]!
    const diff = pinValue === null ? null : shownValue - pinValue
    const good = diff === null ? true : metric.goodWhenUp ? diff >= 0 : diff <= 0

    const onEvent = (e: BridgeEvent) =>
      e.type === "hover"
        ? Message.Hovered({ index: e.index ?? -1 })
        : e.type === "activate"
          ? Message.Activated({ index: e.index })
          : Message.Unpinned()

    const describeDiff = (value: number, base: number) =>
      metric.showPct ? `${metric.diff(value - base)} (${fmtSignedPct(pctChange(value, base))})` : metric.diff(value - base)

    return MetricCard(h).attr("aria-labelledby", "metric-explorer-title").children(
      MetricHeader(
        h,
        { id: "metric-explorer-title", title: "Compare two weeks", subtitle: `Fernhill clinics, updated ${fmtMonthDay(TODAY)}` },
        RangePicker(h, {
          key: "metric-explorer-range",
          label: "Range",
          options: ranges,
          value: model.range,
          onChange: (value) => Message.PickedRange({ range: value })
        })
      ),
      h.div
        .attr("class", "border-b border-border px-5 py-3")
        .children(
          RangePicker(h, {
            key: "metric-explorer-metric",
            label: "Metric",
            options: metrics.map((m) => ({ value: m.id, label: m.label })),
            value: model.metric,
            onChange: (value) => Message.PickedMetric({ metric: value }),
            className: "-ml-1"
          })
        ),
      h.div
        .attr("class", "grid grid-cols-[1fr_17rem]")
        .children(
          h.div
            .attr("class", "min-w-0 px-5 pb-5 pt-5 min-h-[25.6rem]")
            .children(
              h.h3.attr("class", "text-sm font-medium text-foreground").children(metric.title),
              LineChart(h, {
                key: "metric-explorer-chart",
                data: rows,
                aspectRatio: "",
                className: "mt-2 h-[18.5rem]",
                margin: { top: 6, right: 6, bottom: 34, left: 48 },
                yScaleDomainMax: fit.max,
                children: [
                  Grid({
                    horizontal: true,
                    rowTickValues: ticks.map((t) => fit.to(t)),
                    strokeDasharray: "0",
                    fadeHorizontal: false,
                    strokeOpacity: 0.7
                  }),
                  Line({ dataKey: "t", stroke: BLUE, strokeWidth: 1.75, curve: curveLinear, showHighlight: false, fadeEdges: false }),
                  PinMarker(pin, last),
                  XLabels([
                    { index: 0, label: fmtMonthDay(rows[0]!.date), align: "start" },
                    { index: mid, label: fmtMonthDay(rows[mid]!.date), align: "center" },
                    { index: last, label: fmtMonthDay(rows[last]!.date), align: "end" }
                  ]),
                  YLabels(ticks.map((t) => ({ at: fit.to(t), label: metric.format(t) }))),
                  ChartTooltip({
                    showDatePill: false,
                    dotSize: 5,
                    content: (tipH, { point, index }) => {
                      const value = point.v as number
                      return TipPanel(tipH, {
                        title: `Week of ${fmtMonthDay(point.date as Date)}`,
                        rows: [
                          { label: metric.label, value: metric.format(value), color: BLUE, line: "solid" },
                          ...(pinValue === null ? [] : [{ label: "Pinned", value: metric.format(pinValue), color: "var(--foreground)", line: "dashed" as const }])
                        ],
                        footer:
                          pin === null
                            ? "Click to pin this week"
                            : index === pin
                              ? "This is the pinned week"
                              : `${describeDiff(value, pinValue!)} from the pinned week`
                      })
                    }
                  }),
                  ChartBridge({
                    label: `${metric.title}. Arrow keys read each week, Enter pins the week, Escape clears the pin.`,
                    onEvent,
                    announce: (point, index) =>
                      `Week of ${fmtMonthDay(point.date as Date)}: ${metric.format(point.v as number)}${
                        pin === null || index === pin ? "" : `, ${describeDiff(point.v as number, pinValue!)} from the pinned week`
                      }`
                  })
                ]
              })
            ),
          h.aside
            .attr("class", "flex flex-col border-l border-border px-5 pb-5 pt-6")
            .attr("aria-label", "Selected weeks")
            .children(
              h.div
                .key("pinned")
                .attr("class", "flex min-h-[8.5rem] flex-col")
                .children(
                  h.p
                    .attr("class", "flex items-center gap-2 text-sm text-muted-foreground")
                    .children(
                      h.span.key("diamond").attr("aria-hidden", "true").attr("class", "size-2 rotate-45 bg-foreground"),
                      "Pinned"
                    ),
                  pinValue === null
                    ? h.p.key("none").attr("class", "mt-4 text-sm text-muted-foreground").children("None")
                    : h.p
                        .key("value")
                        .attr("class", "mt-4 text-base font-semibold text-foreground")
                        .children(RollingNumber(h, { key: "metric-explorer-pinned", text: metric.format(pinValue) })),
                  pinValue === null
                    ? h.p
                        .key("hint")
                        .attr("class", "sr-only")
                        .children("Click a week on the chart, or press Enter on it, to pin it.")
                    : h.p.key("when").attr("class", "mt-1 text-sm text-muted-foreground").children(`Week of ${fmtMonthDay(rows[pin!]!.date)}`),
                  pinValue === null
                    ? null
                    : h.button
                        .key("clear")
                        .attr("type", "button")
                        .attr(
                          "class",
                          "mt-2 w-fit rounded-md text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/60"
                        )
                        .on("click", Message.Unpinned())
                        .children("Clear pin")
                ),
              h.div
                .key("this-week")
                .attr("class", "flex min-h-[8.5rem] flex-col")
                .children(
                  h.p
                    .attr("class", "flex items-center gap-2 text-sm text-muted-foreground")
                    .children(
                      h.span.key("dot").attr("aria-hidden", "true").attr("class", "size-2 rounded-full").style({ background: BLUE }),
                      model.hovered >= offset && shown !== last ? "Hovered week" : "This week",
                      shown === last ? h.span.key("latest").attr("class", "sr-only").children(", the latest") : null
                    ),
                  h.p
                    .attr("class", "mt-4 text-base font-semibold text-foreground")
                    .children(RollingNumber(h, { key: "metric-explorer-shown", text: metric.format(shownValue) })),
                  h.p.attr("class", "mt-1 text-sm text-muted-foreground").children(`Week of ${fmtMonthDay(rows[shown]!.date)}`)
                ),
              h.div
                .key("difference")
                .attr("class", "flex flex-col")
                .children(
                  h.p.attr("class", "text-sm text-muted-foreground").children("Difference"),
                  diff === null
                    ? h.p.key("none").attr("class", "mt-4 text-sm text-muted-foreground").children("None")
                    : h.p
                        .key("value")
                        .attr("class", cn("mt-4 text-base font-semibold"))
                        .style({ color: shown === pin ? "var(--muted-foreground)" : colorFor(good) })
                        .children(
                          RollingNumber(h, {
                            key: "metric-explorer-diff",
                            text: metric.diff(diff)
                          }),
                          metric.showPct && pinValue !== null
                            ? h.span
                                .key("pct")
                                .attr("class", "ml-2 text-sm font-normal text-muted-foreground")
                                .children(fmtSignedPct(pctChange(shownValue, pinValue)))
                            : null
                        ),
                  diff === null
                    ? h.p.key("hint").attr("class", "sr-only").children("Pin a week to see how far the figure moved from it.")
                    : h.p
                        .key("note")
                        .attr("class", "mt-1 text-sm text-muted-foreground")
                        .children(shown === pin ? "The pinned week itself" : `from the pinned week`)
                )
            )
        )
    )
  }
})

