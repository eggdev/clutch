// Shared by the chart-and-data blocks (metrics-dashboard, kpi-drilldown,
// metric-explorer, revenue-explorer, mrr-waterfall, cohort-retention,
// usage-forecast): number and date formatting, a seeded series generator,
// the delta badge, the range picker, and the pieces that make the ported
// time-series chart (`charts/time-series-chart-shell`) work like the showcase
// charts: a bridge that gives it keyboard control and reports the hovered
// point to the block, a fitted y domain, and axis labels placed from the
// chart's own scales.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import type { Html } from "effect/ui/html"

import { Area } from "@/components/ui/charts/area"
import { AreaChart } from "@/components/ui/charts/area-chart"
import type { AnyH, ChartChild } from "@/components/ui/charts/chart-context"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { curveLinear } from "@/components/ui/charts/visx-shapes"
import { ChartMessage } from "@/components/ui/charts/chart-message"
import { ToggleGroup } from "@/components/ui/toggle-group"
import { ArrowUp, define, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import ArrowDownNode from "lucide/dist/esm/icons/arrow-down.js"
import DownloadNode from "lucide/dist/esm/icons/download.js"
import GripVerticalNode from "lucide/dist/esm/icons/grip-vertical.js"
import Maximize2Node from "lucide/dist/esm/icons/maximize-2.js"
import XNode from "lucide/dist/esm/icons/x.js"

export const ArrowDownIcon = define("arrow-down", ArrowDownNode)
export const DownloadIcon = define("download", DownloadNode)
export const GripIcon = define("grip-vertical", GripVerticalNode)
export const ExpandIcon = define("maximize-2", Maximize2Node)
export const CloseIcon = define("x", XNode)

// -----------------------------------------------------------------------------
// Colors: data colors that have no theme token.
// -----------------------------------------------------------------------------

export const BLUE = "var(--color-blue-400, oklch(0.707 0.165 254.6))"
export const GREEN = "var(--color-green-400, oklch(0.792 0.209 151.7))"
export const CORAL = "var(--color-orange-400, oklch(0.75 0.183 55.9))"
/** The previous period: a dashed muted line. */
export const MUTED_LINE = "color-mix(in oklch, var(--muted-foreground) 85%, transparent)"

// -----------------------------------------------------------------------------
// Formatting. Negative numbers use a real minus sign, as the showcase does.
// -----------------------------------------------------------------------------

export const MINUS = "−"

const int = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })
const one = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export const fmtInt = (n: number) => `${n < 0 ? MINUS : ""}${int.format(Math.abs(Math.round(n)))}`
export const fmtOne = (n: number) => `${n < 0 ? MINUS : ""}${one.format(Math.abs(n))}`
export const fmtPct = (n: number, digits = 1) => `${n < 0 ? MINUS : ""}${Math.abs(n).toFixed(digits)}%`
export const fmtSignedPct = (n: number, digits = 1) => `${n < 0 ? MINUS : "+"}${Math.abs(n).toFixed(digits)}%`
export const fmtUsd = (n: number) => `${n < 0 ? MINUS : ""}$${int.format(Math.abs(Math.round(n)))}`
export const fmtUsd2 = (n: number) =>
  `${n < 0 ? MINUS : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
export const fmtSignedUsd = (n: number) => `${n < 0 ? MINUS : "+"}$${int.format(Math.abs(Math.round(n)))}`
export const fmtSignedInt = (n: number) => `${n < 0 ? MINUS : "+"}${int.format(Math.abs(Math.round(n)))}`

/** `15K`, `5K`, `0`, `1.5M`. */
export const fmtCompact = (n: number) => {
  const a = Math.abs(n)
  const sign = n < 0 ? MINUS : ""
  if (a >= 1_000_000) return `${sign}${Number((a / 1_000_000).toFixed(1))}M`
  if (a >= 1_000) return `${sign}${Number((a / 1_000).toFixed(1))}K`
  return `${sign}${Math.round(a)}`
}
export const fmtCompactUsd = (n: number) => `${n < 0 ? MINUS : ""}$${fmtCompact(Math.abs(n))}`

export const pctChange = (current: number, before: number) => (before === 0 ? 0 : ((current - before) / Math.abs(before)) * 100)

const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" })
const weekdayMonthDay = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" })
const monthYear = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" })
const monthLong = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" })

export const fmtMonthDay = (d: Date) => monthDay.format(d)
export const fmtWeekdayMonthDay = (d: Date) => weekdayMonthDay.format(d)
export const fmtMonthYear = (d: Date) => monthYear.format(d)
export const fmtMonthLong = (d: Date) => monthLong.format(d)

export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1)

/** The showcase's fixed "today": Saturday 31 October 2026. */
export const TODAY = new Date(2026, 9, 31)

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

// -----------------------------------------------------------------------------
// Deterministic sample data
// -----------------------------------------------------------------------------

/** Seeded PRNG (mulberry32): the same seed always gives the same series. */
export const rng = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface DailySeriesOptions {
  readonly seed: number
  /** Days to generate; the last one is `end`. */
  readonly length: number
  readonly end: Date
  readonly base: number
  /** Growth over the whole series, as a fraction (0.2 = +20%). */
  readonly trend?: number
  /** Multipliers by weekday, Sunday first. */
  readonly weekly?: ReadonlyArray<number>
  /** Random wobble, as a fraction of the value. */
  readonly noise?: number
}

/** Busy early in the week, quiet at the weekend. */
export const CLINIC_WEEK = [0.92, 1.01, 1.05, 1.07, 1.03, 0.98, 0.93] as const

export const dailySeries = (o: DailySeriesOptions): ReadonlyArray<number> => {
  const next = rng(o.seed)
  const weekly = o.weekly ?? CLINIC_WEEK
  const out: number[] = []
  for (let i = 0; i < o.length; i++) {
    const day = addDays(o.end, i - (o.length - 1))
    const growth = 1 + (o.trend ?? 0) * (i / Math.max(1, o.length - 1))
    const wobble = 1 + ((next() + next() - 1) * (o.noise ?? 0.05))
    out.push(o.base * growth * (weekly[day.getDay()] ?? 1) * wobble)
  }
  return out
}

/**
 * Scales a series so two windows (the last `window` values and the `window`
 * before them) add up to the given totals; everything older follows the
 * earlier window. A fixed headline number for the default range.
 */
export const fitWindows = (
  series: ReadonlyArray<number>,
  window: number,
  totals: { readonly current: number; readonly before: number }
): ReadonlyArray<number> => {
  const n = series.length
  const sum = (from: number, to: number) => series.slice(from, to).reduce((a, b) => a + b, 0)
  const a = totals.current / sum(n - window, n)
  const b = totals.before / sum(n - 2 * window, n - window)
  return series.map((v, i) => (i >= n - window ? v * a : v * b))
}

// -----------------------------------------------------------------------------
// Delta badge and range picker
// -----------------------------------------------------------------------------

export interface DeltaOptions {
  /** The change in percent: positive is up. */
  readonly pct: number
  /** Which direction is good news: a rise in no-shows is not. */
  readonly good?: "up" | "down"
  readonly digits?: number
  readonly className?: string | undefined
}

/** `↑ 8.1%` in green when the move is good, in coral when it is not. */
export const DeltaBadge = <M>(h: Html.H<M>, o: DeltaOptions) => {
  const up = o.pct >= 0
  const good = (o.good ?? "up") === (up ? "up" : "down")
  return h.span
    .attr("class", cn("inline-flex items-center gap-1 text-xs font-medium tabular-nums", good ? "text-[oklch(0.8_0.13_152)]" : "text-[oklch(0.8_0.12_45)]", o.className))
    .children(
      Icon(h, up ? ArrowUp : ArrowDownIcon, { className: "size-3" }),
      h.span.attr("class", "sr-only").children(up ? "Up" : "Down"),
      fmtPct(Math.abs(o.pct), o.digits ?? 1)
    )
}

export interface RangeOption {
  readonly value: string
  readonly label: string
}

export interface RangePickerOptions<M> {
  /** Unique across the page. */
  readonly key: string
  readonly label: string
  readonly options: ReadonlyArray<RangeOption>
  readonly value: string
  readonly onChange: (value: string) => M
  readonly className?: string | undefined
}

/** Pill buttons in one radio group: the selected pill slides between options. */
export const RangePicker = <M>(h: Html.H<M>, o: RangePickerOptions<M>) =>
  ToggleGroup(h, {
    key: o.key,
    type: "single",
    value: o.value,
    onValueChange: (next: string | ReadonlyArray<string>) => (next === "" ? undefined : o.onChange(next as string)),
    className: cn("gap-0 rounded-full border-0 bg-transparent p-0 [&_button>div]:rounded-xl", o.className),
    attrs: { "aria-label": o.label },
    view: (g: any) =>
      g.root().children(
        ...o.options.map((opt) => g.item(opt.value, { className: "rounded-xl px-4 py-2 text-sm" }).children(opt.label))
      )
  } as any)

// -----------------------------------------------------------------------------
// Chart pieces
// -----------------------------------------------------------------------------

/**
 * A y domain fitted to the data. The shell's y domain is zero-based
 * (`[0, yScaleDomainMax * 1.1]`); values mapped with `to` fill `[0, 100]`
 * exactly, so the plot spans `lo` to `hi` like the showcase. Pass `max` as the
 * chart's `yScaleDomainMax`.
 */
export interface Fit {
  readonly lo: number
  readonly hi: number
  readonly to: (value: number) => number
  readonly from: (t: number) => number
  readonly max: number
}

export const fitDomain = (lo: number, hi: number): Fit => {
  const span = hi - lo || 1
  return {
    lo,
    hi,
    to: (v) => ((v - lo) / span) * 100,
    from: (t) => lo + (t / 100) * span,
    max: 100 / 1.1
  }
}

/** `count` labels spread evenly from `lo` to `hi` (inclusive). */
export const evenTicks = (lo: number, hi: number, count: number) =>
  Array.from({ length: count }, (_, i) => lo + ((hi - lo) * i) / (count - 1))

export interface YLabelTick {
  /** Position in the chart's own y domain (a `Fit.to` value). */
  readonly at: number
  readonly label: string
}

/** Y-axis labels in the left margin, placed with the chart's y scale so they follow its tween. */
export const YLabels = (ticks: ReadonlyArray<YLabelTick>, options: { readonly className?: string } = {}): ChartChild => ({
  kind: "YLabels",
  layer: "post",
  overlay: (h: AnyH, ctx) =>
    h.div
      .key("y-labels")
      .attr("class", cn("pointer-events-none absolute left-0 top-0 h-full text-xs tabular-nums text-muted-foreground", options.className))
      .attr("aria-hidden", "true")
      .style({ width: `${ctx.margin.left}px` })
      .children(
        ...ticks.map((t) =>
          h.span
            .key(`y-${t.label}`)
            .attr("class", "absolute left-0 -translate-y-1/2 whitespace-nowrap leading-none")
            .style({ top: `${ctx.margin.top + (ctx.yScale(t.at) ?? 0)}px` })
            .children(t.label)
        )
      )
})

export interface XLabel {
  /** Row of the chart's data. */
  readonly index: number
  readonly label: string
  readonly align?: "start" | "center" | "end"
}

/** X-axis labels under the plot, placed with the chart's x scale. */
export const XLabels = (labels: ReadonlyArray<XLabel>): ChartChild => ({
  kind: "XLabels",
  layer: "post",
  overlay: (h: AnyH, ctx) =>
    h.div
      .key("x-labels")
      .attr("class", "pointer-events-none absolute left-0 top-0 h-full w-full text-xs text-muted-foreground")
      .attr("aria-hidden", "true")
      .children(
        ...labels.map((l) => {
          const row = ctx.data[l.index]
          const x = row === undefined ? 0 : (ctx.xScale(ctx.xAccessor(row)) ?? 0)
          const align = l.align ?? "center"
          return h.span
            .key(`x-${l.index}`)
            .attr(
              "class",
              cn("absolute whitespace-nowrap leading-none", align === "center" ? "-translate-x-1/2" : align === "end" ? "-translate-x-full" : "")
            )
            .style({ left: `${ctx.margin.left + x}px`, top: `${ctx.margin.top + ctx.innerHeight + 12}px` })
            .children(l.label)
        })
      )
})

// -----------------------------------------------------------------------------
// The bridge: keyboard control of the chart's tooltip, and the hovered point
// reported to the block.
// -----------------------------------------------------------------------------

export type BridgeEvent =
  | { readonly type: "hover"; readonly index: number | null }
  | { readonly type: "activate"; readonly index: number }
  | { readonly type: "escape" }
  /** From a control a block mounts inside the chart (the usage forecast's budget handle). */
  | { readonly type: "budget"; readonly value: number }

export const BRIDGE_ID = "metrics-bridge"

/**
 * Arrow keys, Home and End move the chart's tooltip as the pointer does
 * (shift moves four); Enter or Space reports `activate`; Escape reports
 * `escape`. A click on the chart reports `activate` for the point under the
 * pointer. Every change of the hovered point is reported as `hover`.
 */
const BridgeMount = Mount.makeStream(
  "MetricsChartBridge",
  {
    args: {
      /** The hovered row, or -1. */
      index: Schema.Number,
      count: Schema.Number,
      /** Plot-local x of every row, as JSON. */
      xs: Schema.String
    }
  },
  (node: unknown, first, changes) =>
    Stream.callback<ChartMessage>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const root: HTMLElement = node
        const chart = root.parentElement
        let cur = first
        let xs = JSON.parse(first.xs) as number[]
        let lastHover = first.index
        let kbd = -1
        let suppress = false
        const send = (m: ChartMessage) => Queue.offerUnsafe(queue, m)
        const emit = (event: BridgeEvent) => send(ChartMessage.BrushUpdated({ id: BRIDGE_ID, state: {}, selections: [event] }))
        const moveTo = (i: number) => {
          kbd = i
          const x = xs[i]
          if (x !== undefined) send(ChartMessage.Pointer({ kind: "move", x }))
        }
        const onKey = (event: KeyboardEvent) => {
          const last = cur.count - 1
          if (last < 0) return
          const at = kbd >= 0 ? kbd : cur.index >= 0 ? cur.index : last
          const step = event.shiftKey ? 4 : 1
          switch (event.key) {
            case "ArrowLeft":
            case "ArrowDown":
              moveTo(clamp(at - step, 0, last))
              break
            case "ArrowRight":
            case "ArrowUp":
              moveTo(clamp(at + step, 0, last))
              break
            case "Home":
              moveTo(0)
              break
            case "End":
              moveTo(last)
              break
            case "Enter":
            case " ":
              emit({ type: "activate", index: at })
              break
            case "Escape":
              emit({ type: "escape" })
              break
            default:
              return
          }
          event.preventDefault()
        }
        const onFocus = () => {
          if (cur.index < 0 && cur.count > 0) moveTo(cur.count - 1)
        }
        const onBlur = () => {
          kbd = -1
          send(ChartMessage.Pointer({ kind: "leave", x: 0 }))
        }
        const onDown = () => {
          suppress = true
        }
        const onClick = () => {
          if (lastHover >= 0) emit({ type: "activate", index: lastHover })
        }
        const onLeave = () => {
          suppress = false
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            root.addEventListener("keydown", onKey)
            root.addEventListener("focus", onFocus)
            root.addEventListener("blur", onBlur)
            chart?.addEventListener("mousedown", onDown, true)
            chart?.addEventListener("click", onClick)
            chart?.addEventListener("mouseleave", onLeave)
          }),
          () =>
            Effect.sync(() => {
              root.removeEventListener("keydown", onKey)
              root.removeEventListener("focus", onFocus)
              root.removeEventListener("blur", onBlur)
              chart?.removeEventListener("mousedown", onDown, true)
              chart?.removeEventListener("click", onClick)
              chart?.removeEventListener("mouseleave", onLeave)
            })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            xs = JSON.parse(next.xs) as number[]
            const moved = next.index !== cur.index
            cur = next
            if (!moved) return
            if (next.index >= 0) {
              suppress = false
              lastHover = next.index
              emit({ type: "hover", index: next.index })
            } else if (!suppress) {
              lastHover = -1
              emit({ type: "hover", index: null })
            }
          })
        )
      })
    )
)

export interface BridgeOptions {
  /** What a screen reader hears when the chart takes focus. */
  readonly label: string
  /** The block's message for each event; omit when only the keyboard matters. */
  readonly onEvent?: ((event: BridgeEvent) => unknown) | undefined
  /** Spoken as the hovered point changes. */
  readonly announce?: ((point: Record<string, unknown>, index: number) => string) | undefined
}

/**
 * A chart child that adds keyboard control and hover reporting. It stands in
 * for the brush as the chart's event channel, so a chart cannot have both.
 */
export const ChartBridge = (options: BridgeOptions): ChartChild => ({
  kind: "ChartBrush",
  layer: "post",
  onEvent: options.onEvent,
  overlay: (h: AnyH, ctx) => {
    const tip = ctx.tooltipData
    const xs = ctx.data.map((row) => ctx.xScale(ctx.xAccessor(row)) ?? 0)
    return h.div
      .key("metrics-bridge")
      .attr(
        "class",
        "pointer-events-none absolute inset-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-0"
      )
      .attr("role", "application")
      .attr("tabindex", "0")
      .attr("aria-label", options.label)
      .onMount(
        BridgeMount({ index: tip === null ? -1 : tip.index, count: ctx.data.length, xs: JSON.stringify(xs) }).pipe(
          Mount.map((m) => m as never)
        )
      )
      .children(
        h.span
          .attr("class", "sr-only")
          .attr("aria-live", "polite")
          .children(tip !== null && options.announce !== undefined ? options.announce(tip.point, tip.index) : "")
      )
  }
})

// -----------------------------------------------------------------------------
// Tooltip body
// -----------------------------------------------------------------------------

export interface TipRow {
  readonly label: string
  readonly value: string
  readonly color?: string | undefined
  /** The swatch before the label: a solid or dashed stroke, or none. */
  readonly line?: "solid" | "dashed" | "none" | undefined
}

/** The tooltip panel's content: a small title, labelled rows and an optional footer line. */
export const TipPanel = (h: AnyH, o: { readonly title: string; readonly rows: ReadonlyArray<TipRow>; readonly footer?: string | undefined }) =>
  h.div
    .attr("class", "min-w-44 p-3")
    .children(
      h.p.attr("class", "mb-2 text-xs text-muted-foreground").children(o.title),
      h.div
        .attr("class", "flex flex-col gap-1.5")
        .children(
          ...o.rows.map((r) =>
            h.div
              .key(`tip-${r.label}`)
              .attr("class", "flex items-center justify-between gap-6")
              .children(
                h.span
                  .attr("class", "flex items-center gap-2 text-sm text-muted-foreground")
                  .children(
                    r.line === "none"
                      ? null
                      : h.span
                        .key("swatch")
                        .attr("class", cn("h-0 w-3 border-t-2", r.line === "dashed" ? "border-dashed" : "border-solid"))
                        .style({ borderColor: r.color ?? "currentColor" }),
                    r.label
                  ),
                h.span.attr("class", "text-sm font-medium tabular-nums text-popover-foreground").children(r.value)
              )
          )
        ),
      o.footer === undefined
        ? null
        : h.p.key("tip-footer").attr("class", "mt-2 border-t border-border pt-2 text-xs text-muted-foreground").children(o.footer)
    )

// -----------------------------------------------------------------------------
// Card chrome shared by the blocks
// -----------------------------------------------------------------------------

/** The block's outer card. */
export const MetricCard = <M>(h: Html.H<M>, className = "") =>
  h.section.attr("class", cn("w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground", className))

/** Title and subtitle on the left, controls on the right, over a divider. */
export const MetricHeader = <M>(h: Html.H<M>, o: { readonly title: string; readonly subtitle: string; readonly id: string }, ...controls: unknown[]) =>
  h.header
    .attr("class", "flex items-center justify-between gap-6 border-b border-border px-5 py-4")
    .children(
      h.div
        .attr("class", "min-w-0")
        .children(
          h.h2.attr("id", o.id).attr("class", "text-base font-semibold leading-6 text-foreground").children(o.title),
          h.p.attr("class", "text-sm leading-5 text-muted-foreground").children(o.subtitle)
        ),
      h.div.attr("class", "flex items-center gap-3").children(...(controls as any[]))
    )

// -----------------------------------------------------------------------------
// The daily trend chart: a filled line over a dashed line for the period before
// -----------------------------------------------------------------------------

export interface TrendChartOptions {
  /** Unique across the page. */
  readonly key: string
  readonly className: string
  readonly dates: ReadonlyArray<Date>
  readonly current: ReadonlyArray<number>
  /** The period before, one value per date, or null to hide it. */
  readonly before: ReadonlyArray<number> | null
  readonly noun: string
  /** `30 days before`. */
  readonly beforeLabel: string
  /** A value as the axis and tooltip show it. */
  readonly format: (value: number) => string
  /** The tooltip's value, with its unit. */
  readonly formatValue?: ((value: number) => string) | undefined
}

export const TrendChart = (h: AnyH, o: TrendChartOptions) => {
  const shown = o.before === null ? [...o.current] : [...o.current, ...o.before]
  const fit = fitDomain(Math.min(...shown), Math.max(...shown))
  const rows = o.dates.map((date, i) => ({
    date,
    cur: o.current[i]!,
    prev: o.before?.[i] ?? 0,
    curT: fit.to(o.current[i]!),
    prevT: fit.to(o.before?.[i] ?? o.current[i]!)
  }))
  const ticks = evenTicks(fit.lo, fit.hi, 4)
  const value = o.formatValue ?? o.format
  const last = o.dates.length - 1
  const mid = Math.floor(last / 2)
  const first = o.dates[0]!
  const lastDate = o.dates[last]!
  return AreaChart(h, {
    key: o.key,
    data: rows,
    aspectRatio: "",
    className: o.className,
    margin: { top: 6, right: 0, bottom: 34, left: 48 },
    yScaleDomainMax: fit.max,
    children: [
      Grid({ horizontal: true, rowTickValues: ticks.map((t) => fit.to(t)), strokeDasharray: "0", fadeHorizontal: false, strokeOpacity: 0.7 }),
      Area({
        dataKey: "curT",
        fill: BLUE,
        stroke: BLUE,
        strokeWidth: 1.75,
        fillOpacity: 0.14,
        gradientToOpacity: 0.1,
        showHighlight: false,
        curve: curveLinear
      }),
      o.before === null
        ? null
        : Line({
            dataKey: "prevT",
            stroke: MUTED_LINE,
            strokeWidth: 1.25,
            dashFromIndex: 0,
            dashArray: "3,3",
            fadeEdges: false,
            curve: curveLinear,
            showHighlight: false
          }),
      XLabels([
        { index: 0, label: fmtMonthDay(first), align: "start" },
        { index: mid, label: fmtMonthDay(o.dates[mid]!), align: "center" },
        { index: last, label: fmtMonthDay(lastDate), align: "end" }
      ]),
      YLabels(ticks.map((t) => ({ at: fit.to(t), label: o.format(t) }))),
      ChartTooltip({
        showDatePill: false,
        dotSize: 5,
        content: (tipH, { point }) => {
          const cur = point.cur as number
          const prev = point.prev as number
          const pct = pctChange(cur, prev)
          return TipPanel(tipH, {
            title: fmtWeekdayMonthDay(point.date as Date),
            rows: [
              { label: o.noun, value: value(cur), color: BLUE, line: "solid" },
              ...(o.before === null ? [] : [{ label: o.beforeLabel, value: value(prev), color: MUTED_LINE, line: "dashed" as const }])
            ],
            ...(o.before === null ? {} : { footer: `${pct >= 0 ? "Up" : "Down"} ${Math.abs(pct).toFixed(1)}% on that day` })
          })
        }
      }),
      ChartBridge({
        label: `${o.noun} by day, ${fmtMonthDay(first)} to ${fmtMonthDay(lastDate)}. Arrow keys read each day.`,
        announce: (point) => `${fmtWeekdayMonthDay(point.date as Date)}: ${value(point.cur as number)}`
      })
    ]
  } as never)
}

/** Sparkline domain that keeps the line's swing small, as the tiles show it. */
export const sparkDomain = (xs: ReadonlyArray<number>): [number, number] => {
  const lo = Math.min(...xs)
  const hi = Math.max(...xs)
  const span = hi - lo || 1
  return [lo - span, hi + span * 0.2]
}
