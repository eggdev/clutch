// Usage forecast: where this billing period's usage is heading, and when it
// reaches the budget. The budget is a handle on the chart; drag it, or use
// the arrow keys, and the date it is reached (and the extra cost) follow.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import type { AnyH, ChartChild } from "@/components/ui/charts/chart-context"
import { ChartMessage } from "@/components/ui/charts/chart-message"
import { Grid } from "@/components/ui/charts/grid"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import {
  addDays,
  BLUE,
  BRIDGE_ID,
  type BridgeEvent,
  ChartBridge,
  clamp,
  fmtInt,
  fmtMonthDay,
  fmtPct,
  fmtUsd2,
  fmtWeekdayMonthDay,
  GripIcon,
  MetricCard,
  MetricHeader,
  RangePicker,
  rng,
  TipPanel,
  XLabels,
  YLabels
} from "./_metrics"
import { RollingNumber } from "./_roll"

// -----------------------------------------------------------------------------
// Sample data. Day 1 is Oct 11, day 21 is today (Oct 31), day 31 is Nov 10.
// The unit prices are assumptions: the showcase states only the extra costs.
// -----------------------------------------------------------------------------

const DAYS = 31
const TODAY_DAY = 21
const DAY_ONE = new Date(2026, 9, 10)
const dayDate = (day: number) => addDays(DAY_ONE, day)

interface Usage {
  readonly id: string
  readonly tab: string
  /** `Text reminders reach the budget on Nov 6.` */
  readonly noun: string
  /** `messages`. */
  readonly unit: string
  readonly seed: number
  readonly used: number
  readonly projected: number
  readonly low: number
  readonly high: number
  readonly budget: number
  /** Budget handle step, and the chart's top and tick spacing. */
  readonly step: number
  readonly top: number
  readonly tick: number
  /** Cost of one unit over the budget. */
  readonly rate: number
}

const usages: ReadonlyArray<Usage> = [
  { id: "reminders", tab: "Reminders", noun: "Text reminders", unit: "messages", seed: 11, used: 6256, projected: 9495, low: 8782, high: 10207, budget: 8000, step: 250, top: 15000, tick: 5000, rate: 0.03 },
  { id: "video", tab: "Video", noun: "Video visits", unit: "minutes", seed: 17, used: 27723, projected: 39517, low: 36923, high: 42112, budget: 45000, step: 1000, top: 60000, tick: 20000, rate: 0.04 },
  { id: "forms", tab: "Forms", noun: "Intake forms", unit: "forms", seed: 23, used: 2460, projected: 3869, low: 3559, high: 4178, budget: 2000, step: 50, top: 6000, tick: 2000, rate: 0.08 }
]

interface Row {
  readonly date: Date
  readonly day: number
  /** What the line shows: usage so far, then the forecast. */
  readonly y: number
  readonly forecast: boolean
  readonly low: number
  readonly high: number
}

/** Cumulative usage to today (a little faster each day), then a straight forecast with a widening range. */
const buildRows = (u: Usage): ReadonlyArray<Row> => {
  const next = rng(u.seed)
  const weights = Array.from({ length: TODAY_DAY }, (_, i) => (0.84 + 0.32 * (i / (TODAY_DAY - 1))) * (1 + (next() - 0.5) * 0.5))
  const total = weights.reduce((a, b) => a + b, 0)
  let acc = 0
  const rows: Row[] = weights.map((w, i) => {
    acc += (w / total) * u.used
    const y = i === TODAY_DAY - 1 ? u.used : acc
    return { date: dayDate(i + 1), day: i + 1, y, forecast: false, low: y, high: y }
  })
  const slope = (u.projected - u.used) / (DAYS - TODAY_DAY)
  const half = (u.high - u.low) / 2
  for (let day = TODAY_DAY + 1; day <= DAYS; day++) {
    const k = (day - TODAY_DAY) / (DAYS - TODAY_DAY)
    const mid = u.used + slope * (day - TODAY_DAY)
    rows.push({ date: dayDate(day), day, y: mid, forecast: true, low: mid - half * k, high: mid + half * k })
  }
  return rows
}

const seriesByUsage = new Map(usages.map((u) => [u.id, buildRows(u)] as const))

interface Crossing {
  /** Fractional day on the chart where the line meets the budget. */
  readonly at: number
  /** The day it counts as reached. */
  readonly day: number
  readonly passed: boolean
}

/** Where usage meets the budget: in the past, or on the forecast, or not this period. */
const crossingOf = (rows: ReadonlyArray<Row>, budget: number): Crossing | null => {
  for (let i = 0; i < TODAY_DAY; i++) {
    const row = rows[i]!
    if (row.y >= budget) {
      const before = i === 0 ? 0 : rows[i - 1]!.y
      const f = row.y === before ? 0 : (budget - before) / (row.y - before)
      return { at: i === 0 ? 1 : i + f, day: row.day, passed: true }
    }
  }
  const today = rows[TODAY_DAY - 1]!.y
  const end = rows[DAYS - 1]!.y
  if (end < budget) return null
  const at = TODAY_DAY + ((budget - today) / (end - today)) * (DAYS - TODAY_DAY)
  return { at, day: Math.ceil(at - 1e-9), passed: false }
}

const costOf = (u: Usage, amount: number, budget: number) => Math.max(0, amount - budget) * u.rate

const fmtK = (n: number) => (n === 0 ? "0" : n >= 1000 ? `${n / 1000}K` : String(n))

// -----------------------------------------------------------------------------
// The budget handle, mounted inside the chart
// -----------------------------------------------------------------------------

/**
 * Drag with the pointer or press arrow keys, Page Up/Down or Home/End. It
 * reports `budget` events through the chart's brush channel, where
 * `ChartBridge` hands them to the block.
 */
const BudgetHandleMount = Mount.makeStream(
  "UsageForecastBudgetHandle",
  {
    args: {
      budget: Schema.Number,
      top: Schema.Number,
      step: Schema.Number,
      marginTop: Schema.Number,
      innerHeight: Schema.Number
    }
  },
  (node: unknown, first, changes) =>
    Stream.callback<ChartMessage>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const root: HTMLElement = node
        let cur = first
        let dragging = false
        let grab = 0
        const emit = (value: number) =>
          Queue.offerUnsafe(
            queue,
            ChartMessage.BrushUpdated({
              id: BRIDGE_ID,
              state: {},
              selections: [{ type: "budget", value: clamp(Math.round(value / cur.step) * cur.step, cur.step, cur.top) } satisfies BridgeEvent]
            })
          )
        const valueAt = (clientY: number) => {
          const box = root.parentElement?.getBoundingClientRect()
          if (box === undefined) return cur.budget
          const y = clientY + grab - box.top - cur.marginTop
          return (1 - y / cur.innerHeight) * cur.top
        }
        const down = (event: PointerEvent) => {
          if (event.button !== 0) return
          const box = root.getBoundingClientRect()
          grab = box.top + box.height / 2 - event.clientY
          dragging = true
          root.setPointerCapture(event.pointerId)
          root.focus({ preventScroll: true })
          event.preventDefault()
        }
        const move = (event: PointerEvent) => {
          if (dragging) emit(valueAt(event.clientY))
        }
        const up = (event: PointerEvent) => {
          dragging = false
          if (root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId)
        }
        const key = (event: KeyboardEvent) => {
          const big = cur.step * 5
          const step = event.shiftKey ? big : cur.step
          switch (event.key) {
            case "ArrowUp":
            case "ArrowRight":
              emit(cur.budget + step)
              break
            case "ArrowDown":
            case "ArrowLeft":
              emit(cur.budget - step)
              break
            case "PageUp":
              emit(cur.budget + big)
              break
            case "PageDown":
              emit(cur.budget - big)
              break
            case "Home":
              emit(cur.step)
              break
            case "End":
              emit(cur.top)
              break
            default:
              return
          }
          event.preventDefault()
        }
        // The chart under the handle must not take these as its own hover or click.
        const keep = (event: Event) => event.stopPropagation()
        const kept = ["mousedown", "mousemove", "click"] as const
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            root.addEventListener("pointerdown", down)
            root.addEventListener("pointermove", move)
            root.addEventListener("pointerup", up)
            root.addEventListener("pointercancel", up)
            root.addEventListener("keydown", key)
            for (const name of kept) root.addEventListener(name, keep)
          }),
          () =>
            Effect.sync(() => {
              root.removeEventListener("pointerdown", down)
              root.removeEventListener("pointermove", move)
              root.removeEventListener("pointerup", up)
              root.removeEventListener("pointercancel", up)
              root.removeEventListener("keydown", key)
              for (const name of kept) root.removeEventListener(name, keep)
            })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            cur = next
          })
        )
      })
    )
)

// -----------------------------------------------------------------------------
// The chart's own drawing: area, forecast, range, today, budget, crossing
// -----------------------------------------------------------------------------

const Forecast = (u: Usage, rows: ReadonlyArray<Row>, budget: number, crossing: Crossing | null): ChartChild => ({
  kind: "UsageForecast",
  layer: "pre",
  series: { dataKey: "y", stroke: BLUE, strokeWidth: 1.75 },
  render: (h: AnyH, ctx) => {
    const x = (row: Row) => ctx.xScale(row.date) ?? 0
    const y = (v: number) => ctx.yScale(v) ?? 0
    const x0 = x(rows[0]!)
    const xEnd = x(rows[DAYS - 1]!)
    const xAt = (day: number) => x0 + ((day - 1) / (DAYS - 1)) * (xEnd - x0)
    const past = rows.slice(0, TODAY_DAY)
    const future = rows.slice(TODAY_DAY - 1)
    const pts = (rs: ReadonlyArray<Row>, v: (r: Row) => number) => rs.map((r) => `${x(r)},${y(v(r))}`)
    const base = y(0)
    const xToday = x(rows[TODAY_DAY - 1]!)
    const line = `M ${pts(past, (r) => r.y).join(" L ")}`
    const fill = `${line} L ${xToday},${base} L ${x0},${base} Z`
    const dashed = `M ${pts(future, (r) => r.y).join(" L ")}`
    const band = `M ${pts(future, (r) => r.high).join(" L ")} L ${[...pts(future, (r) => r.low)].reverse().join(" L ")} Z`
    const yBudget = y(budget)
    const gradientId = `${ctx.id}-usage-fill`
    const mark = crossing === null ? null : { x: xAt(crossing.at), y: yBudget }
    return h.g
      .key("usage-forecast")
      .children(
        h.defs.children(
          h.linearGradient
            .key("fill")
            .attrs({ id: gradientId, x1: "0", x2: "0", y1: "0", y2: "1" })
            .children(
              h.stop.key("a").attrs({ offset: "0%", "stop-color": BLUE, "stop-opacity": "0.2" }),
              h.stop.key("b").attrs({ offset: "100%", "stop-color": BLUE, "stop-opacity": "0.1" })
            )
        ),
        h.path.key("fill").attrs({ d: fill, fill: `url(#${gradientId})`, stroke: "none" }),
        h.path.key("band").attrs({ d: band, fill: BLUE, "fill-opacity": "0.2", stroke: "none" }),
        h.path.key("past").attrs({ d: line, fill: "none", stroke: BLUE, "stroke-width": "1.75", "stroke-linejoin": "round" }),
        h.path.key("future").attrs({ d: dashed, fill: "none", stroke: BLUE, "stroke-width": "1.75", "stroke-dasharray": "5 3" }),
        h.line.key("today").attrs({ x1: String(xToday), x2: String(xToday), y1: "0", y2: String(base), stroke: "var(--foreground)", "stroke-opacity": "0.7", "stroke-width": "1" }),
        h.line
          .key("budget")
          .attrs({ x1: "0", x2: String(ctx.innerWidth), y1: String(yBudget), y2: String(yBudget), stroke: "var(--foreground)", "stroke-opacity": "0.85", "stroke-width": "1", "stroke-dasharray": "2 3" }),
        mark === null
          ? null
          : h.line
              .key("drop")
              .attrs({ x1: String(mark.x), x2: String(mark.x), y1: String(mark.y), y2: String(base), stroke: "var(--foreground)", "stroke-opacity": "0.7", "stroke-width": "1", "stroke-dasharray": "2 3" }),
        mark === null
          ? null
          : h.circle.key("cross").attrs({ cx: String(mark.x), cy: String(mark.y), r: "4.5", fill: "var(--foreground)", stroke: "var(--card)", "stroke-width": "1.5" })
      )
  },
  overlay: (h: AnyH, ctx) => {
    const todayRow = ctx.data[TODAY_DAY - 1]
    const xToday = todayRow === undefined ? 0 : (ctx.xScale(ctx.xAccessor(todayRow)) ?? 0)
    const top = ctx.margin.top
    return h.div
      .key("usage-captions")
      .attr("class", "pointer-events-none absolute inset-0 text-xs text-muted-foreground")
      .attr("aria-hidden", "true")
      .children(
        h.span
          .key("today")
          .attr("class", "absolute -translate-x-full whitespace-nowrap pr-2 leading-none")
          .style({ left: `${ctx.margin.left + xToday}px`, top: `${top + 2}px` })
          .children("Today"),
        h.span
          .key("forecast")
          .attr("class", "absolute whitespace-nowrap pl-2 leading-none")
          .style({ left: `${ctx.margin.left + xToday}px`, top: `${top + 2}px` })
          .children("Forecast")
      )
  }
})

const BudgetHandle = (u: Usage, budget: number, valueText: string): ChartChild => ({
  kind: "BudgetHandle",
  layer: "post",
  overlay: (h: AnyH, ctx) => {
    const y = ctx.margin.top + (ctx.yScale(budget) ?? 0)
    return h.div
      .key("budget-handle")
      .attr("role", "slider")
      .attr("tabindex", "0")
      .attr("aria-label", "Budget")
      .attr("aria-orientation", "vertical")
      .attr("aria-valuemin", String(u.step))
      .attr("aria-valuemax", String(u.top))
      .attr("aria-valuenow", String(budget))
      .attr("aria-valuetext", valueText)
      .attr(
        "class",
        cn(
          "absolute flex h-8 -translate-y-1/2 cursor-grab touch-none select-none items-center gap-1.5 rounded-full border border-border bg-card pl-2 pr-3 text-xs font-medium text-foreground shadow-sm outline-none",
          "hover:bg-accent focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/60 active:cursor-grabbing"
        )
      )
      .style({ left: `${ctx.margin.left + 10}px`, top: `${y}px` })
      .onMount(
        BudgetHandleMount({ budget, top: u.top, step: u.step, marginTop: ctx.margin.top, innerHeight: ctx.innerHeight }).pipe(
          Mount.map((m) => m as never)
        )
      )
      .children(
        Icon(h, GripIcon, { className: "size-3 text-muted-foreground" }),
        h.span.key("label").attr("class", "tabular-nums").children(`Budget ${fmtInt(budget)}`)
      )
  }
})

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedTab: { tab: Schema.String },
  SetBudget: { value: Schema.Number },
  Ignored: {}
})

const budgetKey = (id: string) => `budget_${id}` as "budget_reminders" | "budget_video" | "budget_forms"

export const UsageForecast = Html.component({
  name: "UsageForecast",
  model: Schema.Struct({
    tab: Schema.String,
    budget_reminders: Schema.Number,
    budget_video: Schema.Number,
    budget_forms: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ tab: "reminders", budget_reminders: 8000, budget_video: 45000, budget_forms: 2000 }),
  update: {
    PickedTab: ($, { tab }) => $.evolve({ tab }),
    SetBudget: ($, { value }) => {
      const u = usages.find((x) => x.id === $.model.tab) ?? usages[0]!
      return $.evolve({ [budgetKey(u.id)]: clamp(value, u.step, u.top) })
    },
    Ignored: ($) => $.model
  },
  view: (h, model) => {
    const u = usages.find((x) => x.id === model.tab) ?? usages[0]!
    const rows = seriesByUsage.get(u.id)!
    const budget = model[budgetKey(u.id)]
    const crossing = crossingOf(rows, budget)
    const headline =
      crossing === null
        ? `${u.noun} stay under the budget this period.`
        : `${u.noun} ${crossing.passed ? "passed" : "reach"} the budget on ${fmtMonthDay(dayDate(crossing.day))}.`

    const usedPct = (u.used / budget) * 100
    const costMid = costOf(u, u.projected, budget)
    const costLow = costOf(u, u.low, budget)
    const costHigh = costOf(u, u.high, budget)
    const noExtra = costHigh === 0

    const ticks = [0, 1, 2, 3].map((i) => i * u.tick)
    const handleText = `${fmtInt(budget)} ${u.unit}. ${headline}`

    const stat = (id: string, label: string, value: string, sub: string, last = false) =>
      h.div
        .key(id)
        .attr("class", cn("flex flex-col px-5 py-3", !last && "border-r border-border"))
        .children(
          h.span.attr("class", "text-sm leading-5 text-muted-foreground").children(label),
          h.span
            .attr("class", "text-sm font-medium leading-5 text-foreground")
            .children(RollingNumber(h, { key: `usage-${id}`, text: value }), h.span.key("unit").children(id === "cost" ? "" : ` ${u.unit}`)),
          h.span.attr("class", "text-xs leading-5 text-muted-foreground").children(sub)
        )

    const onEvent = (e: BridgeEvent) => (e.type === "budget" ? Message.SetBudget({ value: e.value }) : Message.Ignored())

    return MetricCard(h).attr("aria-labelledby", "usage-forecast-title").children(
      MetricHeader(
        h,
        { id: "usage-forecast-title", title: "Usage this billing period", subtitle: `Day ${TODAY_DAY} of ${DAYS}, ends ${fmtMonthDay(dayDate(DAYS))}` },
        RangePicker(h, {
          key: "usage-forecast-tabs",
          label: "Usage",
          options: usages.map((x) => ({ value: x.id, label: x.tab })),
          value: u.id,
          onChange: (value) => Message.PickedTab({ tab: value })
        })
      ),
      h.h3
        .attr("class", "border-b border-border px-5 py-4 text-xl font-semibold leading-7 text-foreground")
        .attr("aria-live", "polite")
        .children(headline),
      h.div
        .attr("class", "grid grid-cols-3 border-b border-border")
        .children(
          stat("used", "Used so far", fmtInt(u.used), `${fmtPct(usedPct)} of budget`),
          stat("projected", `By ${fmtMonthDay(dayDate(DAYS))}`, fmtInt(u.projected), `${fmtInt(u.low)} to ${fmtInt(u.high)}`),
          h.div
            .key("cost")
            .attr("class", "flex flex-col px-5 py-3")
            .children(
              h.span.attr("class", "text-sm leading-5 text-muted-foreground").children("Extra cost"),
              h.span
                .attr("class", "text-sm font-medium leading-5 text-foreground")
                .children(RollingNumber(h, { key: "usage-cost", text: fmtUsd2(costMid) })),
              h.span
                .attr("class", "text-xs leading-5 text-muted-foreground")
                .children(noExtra ? "None expected" : `${fmtUsd2(costLow)} to ${fmtUsd2(costHigh)}`)
            )
        ),
      LineChart(h, {
        key: "usage-forecast-chart",
        data: rows.map((r) => ({ ...r })),
        aspectRatio: "",
        className: "h-[20.1rem]",
        margin: { top: 21, right: 20, bottom: 45, left: 75 },
        yScaleDomainMax: u.top / 1.1,
        children: [
          Grid({ horizontal: true, rowTickValues: ticks, strokeDasharray: "0", fadeHorizontal: false, strokeOpacity: 0.7 }),
          Forecast(u, rows, budget, crossing),
          XLabels([
            { index: 0, label: fmtMonthDay(rows[0]!.date), align: "start" },
            { index: TODAY_DAY - 1, label: fmtMonthDay(rows[TODAY_DAY - 1]!.date), align: "center" },
            { index: DAYS - 1, label: fmtMonthDay(rows[DAYS - 1]!.date), align: "end" }
          ]),
          YLabels(ticks.map((t) => ({ at: t, label: fmtK(t) })), { className: "[&>span]:left-auto [&>span]:right-3" }),
          ChartTooltip({
            showDatePill: false,
            dotSize: 5,
            content: (tipH, { point }) => {
              const value = point.y as number
              const forecast = point.forecast as boolean
              const gap = budget - value
              return TipPanel(tipH, {
                title: `${fmtWeekdayMonthDay(point.date as Date)}${forecast ? ", forecast" : ""}`,
                rows: [
                  { label: forecast ? "Forecast" : "Used so far", value: `${fmtInt(value)} ${u.unit}`, color: BLUE, line: forecast ? "dashed" : "solid" },
                  ...(forecast
                    ? [{ label: "Range", value: `${fmtInt(point.low as number)} to ${fmtInt(point.high as number)}`, line: "none" as const }]
                    : []),
                  { label: "Share of budget", value: fmtPct((value / budget) * 100), line: "none" }
                ],
                footer: gap >= 0 ? `${fmtInt(gap)} ${u.unit} under the budget` : `${fmtInt(-gap)} ${u.unit} over the budget`
              })
            }
          }),
          BudgetHandle(u, budget, handleText),
          ChartBridge({
            label: `Usage by day, ${fmtMonthDay(rows[0]!.date)} to ${fmtMonthDay(rows[DAYS - 1]!.date)}. Arrow keys read each day.`,
            onEvent,
            announce: (point) => `${fmtWeekdayMonthDay(point.date as Date)}: ${fmtInt(point.y as number)} ${u.unit}${point.forecast ? ", forecast" : ""}`
          })
        ]
      })
    )
  }
})
