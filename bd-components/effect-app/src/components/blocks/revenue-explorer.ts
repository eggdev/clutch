// Revenue explorer: recurring revenue split into new, upgrades and lost, with
// a brush under the chart that zooms the range (drag the window or its edges,
// or use the arrow keys on them).
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { area as d3Area, line as d3Line } from "d3-shape"

import type { AnyH, ChartChild } from "@/components/ui/charts/chart-context"
import { Grid } from "@/components/ui/charts/grid"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { curveLinear } from "@/components/ui/charts/visx-shapes"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import {
  ChartBridge,
  clamp,
  DeltaBadge,
  fitDomain,
  fmtMonthYear,
  fmtPct,
  fmtSignedUsd,
  fmtUsd,
  MetricCard,
  MetricHeader,
  MINUS,
  pctChange,
  RangePicker,
  rng,
  TipPanel,
  XLabels,
  YLabels
} from "./_metrics"
import { RollingNumber } from "./_roll"

/** Data colors for this block, softer than the chart palette so the filled areas stay calm. */
const BLUE = "oklch(0.72 0.12 250)"
const GREEN = "oklch(0.74 0.13 150)"
const CORAL = "oklch(0.74 0.14 38)"

// -----------------------------------------------------------------------------
// Sample data: 24 months, Nov 2024 to Oct 2026. The last 12 months add up to the
// showcase's headline figures; everything else (the earlier year, the month
// shapes) is generated.
// -----------------------------------------------------------------------------

const MONTHS = 24
const MIN_LEN = 3
const monthDate = (i: number) => new Date(2024, 10 + i, 1)

/** Twelve months of wobble per year, scaled to hit each year's total exactly. */
const flow = (seed: number, wobble: number, prior: number, now: number): ReadonlyArray<number> => {
  const next = rng(seed)
  const raw = Array.from({ length: MONTHS }, (_, i) => (1 + (next() - 0.5) * 2 * wobble) * (i < 12 ? 0.8 + (0.2 * i) / 11 : 0.9 + (0.2 * (i - 12)) / 11))
  const year = (from: number, total: number) => {
    const part = raw.slice(from, from + 12)
    const sum = part.reduce((a, b) => a + b, 0)
    const scaled = part.map((v) => Math.round((v / sum) * total))
    scaled[11] = total - scaled.slice(0, 11).reduce((a, b) => a + b, 0)
    return scaled
  }
  return [...year(0, prior), ...year(12, now)]
}

const added = flow(5, 0.28, 33600, 51357)
const upgrades = flow(9, 0.3, 15800, 24332)
const lost = flow(13, 0.25, 17678, 26648)

/** Recurring revenue at the end of month `i - 1`; `mrr[24]` is the latest month. */
const mrr: number[] = [58974]
for (let i = 0; i < MONTHS; i++) mrr.push(mrr[i]! + added[i]! + upgrades[i]! - lost[i]!)

const sumOf = (xs: ReadonlyArray<number>, from: number, to: number) => xs.slice(from, to + 1).reduce((a, b) => a + b, 0)

/** Share of revenue lost in a month, averaged over months `from` to `to`. */
const churnOf = (from: number, to: number) => {
  let total = 0
  for (let i = from; i <= to; i++) total += (lost[i]! / mrr[i]!) * 100
  return total / (to - from + 1)
}

interface WindowStats {
  readonly len: number
  readonly start: number
  readonly end: number
  readonly sumAdded: number
  readonly sumUpgrades: number
  readonly sumLost: number
  readonly perMonth: number
  readonly churn: number
  /** The months before the window, as many as there are (up to its length). */
  readonly prior: { readonly perMonth: number; readonly churn: number } | null
}

const windowStats = (s: number, e: number): WindowStats => {
  const len = e - s + 1
  const ps = Math.max(0, s - len)
  return {
    len,
    start: mrr[s]!,
    end: mrr[e + 1]!,
    sumAdded: sumOf(added, s, e),
    sumUpgrades: sumOf(upgrades, s, e),
    sumLost: sumOf(lost, s, e),
    perMonth: (mrr[e + 1]! - mrr[s]!) / len,
    churn: churnOf(s, e),
    prior: s === 0 ? null : { perMonth: (mrr[s]! - mrr[ps]!) / (s - ps), churn: churnOf(ps, s - 1) }
  }
}

// -----------------------------------------------------------------------------
// The chart's drawing
// -----------------------------------------------------------------------------

type SeriesId = "new" | "upgrades" | "lost"

interface FlowRow {
  readonly date: Date
  readonly index: number
  readonly added: number
  readonly upgrades: number
  readonly lost: number
  readonly net: number
  /** Net of the same month in the period before, when there is one. */
  readonly prevNet: number | null
  readonly prevDate: Date | null
  readonly tNew: number
  readonly tStack: number
  readonly tLost: number
}

const FlowArea = (o: {
  readonly id: SeriesId
  readonly dataKey: string
  readonly color: string
  readonly fillOpacity: number
  readonly bottom: (r: FlowRow) => number
  readonly top: (r: FlowRow) => number
  readonly fit: (v: number) => number
}): ChartChild => ({
  kind: `FlowArea-${o.id}`,
  layer: "pre",
  series: { dataKey: o.dataKey, stroke: o.color, strokeWidth: 1 },
  render: (h: AnyH, ctx) => {
    const rows = ctx.data as unknown as FlowRow[]
    const x = (r: FlowRow) => ctx.xScale(r.date) ?? 0
    const y = (v: number) => ctx.yScale(o.fit(v)) ?? 0
    const fill = d3Area<FlowRow>().x(x).y0((r) => y(o.bottom(r))).y1((r) => y(o.top(r))).curve(curveLinear)(rows)
    const edge = d3Line<FlowRow>().x(x).y((r) => y(o.top(r))).curve(curveLinear)(rows)
    return h.g
      .key(`flow-${o.id}`)
      .children(
        h.path.key("fill").attrs({ d: fill ?? "", fill: o.color, "fill-opacity": String(o.fillOpacity), stroke: "none" }),
        h.path.key("edge").attrs({ d: edge ?? "", fill: "none", stroke: o.color, "stroke-width": "1", "stroke-linejoin": "round" })
      )
  }
})

/** This period's net per month (white) over the same months of the period before (dashed). */
const NetLines = (fit: (v: number) => number): ChartChild => ({
  kind: "NetLines",
  layer: "post",
  render: (h: AnyH, ctx) => {
    const rows = ctx.data as unknown as FlowRow[]
    const x = (r: FlowRow) => ctx.xScale(r.date) ?? 0
    const now = d3Line<FlowRow>().x(x).y((r) => ctx.yScale(fit(r.net)) ?? 0).curve(curveLinear)(rows)
    const before = d3Line<FlowRow>()
      .defined((r) => r.prevNet !== null)
      .x(x)
      .y((r) => ctx.yScale(fit(r.prevNet ?? 0)) ?? 0)
      .curve(curveLinear)(rows)
    return h.g
      .key("net-lines")
      .attr("pointer-events", "none")
      .children(
        before === null
          ? null
          : h.path.key("before").attrs({ d: before, fill: "none", stroke: "var(--muted-foreground)", "stroke-width": "1.25", "stroke-dasharray": "3 3" }),
        h.path.key("now").attrs({ d: now ?? "", fill: "none", stroke: "var(--foreground)", "stroke-width": "1.75", "stroke-linejoin": "round" })
      )
  }
})

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  PickedRange: { months: Schema.Number },
  ToggledSeries: { id: Schema.String },
  ToggledEarlier: { on: Schema.Boolean },
  /** The brush window, from a pointer drag. */
  SetWindow: { start: Schema.Number, end: Schema.Number },
  /** The brush from the keyboard: `part` is `start`, `end` or `body`. */
  Nudged: { part: Schema.String, delta: Schema.Number },
  Ignored: {}
})

const nudge = (s: number, e: number, part: string, delta: number) => {
  const len = e - s
  if (part === "start") return { start: clamp(s + delta, 0, e - (MIN_LEN - 1)), end: e }
  if (part === "end") return { start: s, end: clamp(e + delta, s + (MIN_LEN - 1), MONTHS - 1) }
  const start = clamp(s + delta, 0, MONTHS - 1 - len)
  return { start, end: start + len }
}

/** Dragging the brush: the window, or one of its edges; a press outside it centers the window there. */
const BrushDrag = Mount.makeStream(
  "RevenueExplorerBrush",
  { args: { start: Schema.Number, end: Schema.Number } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const root: HTMLElement = node
        let cur = first
        let part: "start" | "end" | "body" | null = null
        let anchor = 0
        let s0 = 0
        let e0 = 0
        const monthAt = (event: PointerEvent) => {
          const box = root.getBoundingClientRect()
          return clamp(Math.round(((event.clientX - box.left) / box.width) * (MONTHS - 1)), 0, MONTHS - 1)
        }
        const send = (start: number, end: number) => Queue.offerUnsafe(queue, Message.SetWindow({ start, end }))
        const down = (event: PointerEvent) => {
          if (event.button !== 0) return
          const target = event.target instanceof Element ? event.target : null
          const hit = target?.closest("[data-part]")?.getAttribute("data-part")
          const at = monthAt(event)
          if (hit === "start" || hit === "end" || hit === "body") {
            part = hit
            s0 = cur.start
            e0 = cur.end
            anchor = at
          } else {
            // Center the window under the press, then drag it from there.
            const len = cur.end - cur.start
            const start = clamp(at - Math.floor(len / 2), 0, MONTHS - 1 - len)
            part = "body"
            s0 = start
            e0 = start + len
            anchor = at
            send(s0, e0)
          }
          root.setPointerCapture(event.pointerId)
          root.querySelector<HTMLElement>(`[data-part=${part}]`)?.focus({ preventScroll: true })
          event.preventDefault()
        }
        const move = (event: PointerEvent) => {
          if (part === null) return
          const delta = monthAt(event) - anchor
          const next = nudge(s0, e0, part, delta)
          if (next.start !== cur.start || next.end !== cur.end) send(next.start, next.end)
        }
        const up = (event: PointerEvent) => {
          part = null
          if (root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId)
        }
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            root.addEventListener("pointerdown", down)
            root.addEventListener("pointermove", move)
            root.addEventListener("pointerup", up)
            root.addEventListener("pointercancel", up)
          }),
          () =>
            Effect.sync(() => {
              root.removeEventListener("pointerdown", down)
              root.removeEventListener("pointermove", move)
              root.removeEventListener("pointerup", up)
              root.removeEventListener("pointercancel", up)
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

const ranges = [3, 6, 12, 24] as const

const seriesInfo: ReadonlyArray<{ readonly id: SeriesId; readonly label: string; readonly color: string }> = [
  { id: "new", label: "New", color: BLUE },
  { id: "upgrades", label: "Upgrades", color: GREEN },
  { id: "lost", label: "Lost", color: CORAL }
]

const GOOD = "oklch(0.8 0.13 152)"

export const RevenueExplorer = Html.component({
  name: "RevenueExplorer",
  model: Schema.Struct({
    /** First and last month of the window (0 to 23). */
    start: Schema.Number,
    end: Schema.Number,
    hidden: Schema.Array(Schema.String),
    earlier: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ start: 12, end: 23, hidden: [], earlier: false }),
  update: {
    PickedRange: ($, { months }) => $.evolve({ start: MONTHS - months, end: MONTHS - 1 }),
    ToggledSeries: ($, { id }) => $.evolve({ hidden: $.model.hidden.includes(id) ? $.model.hidden.filter((x) => x !== id) : [...$.model.hidden, id] }),
    ToggledEarlier: ($, { on }) => $.evolve({ earlier: on }),
    SetWindow: ($, { start, end }) => $.evolve({ start: clamp(start, 0, MONTHS - MIN_LEN), end: clamp(end, MIN_LEN - 1, MONTHS - 1) }),
    Nudged: ($, { part, delta }) => $.evolve(nudge($.model.start, $.model.end, part, delta)),
    Ignored: ($) => $.model
  },
  view: (h, model) => {
    const { start, end } = model
    const w = windowStats(start, end)
    const shown = (id: SeriesId) => !model.hidden.includes(id)
    const active = end === MONTHS - 1 && (ranges as ReadonlyArray<number>).includes(w.len) ? String(w.len) : "custom"
    const firstMonth = monthDate(start)
    const lastMonth = monthDate(end)

    // Rows for the months in the window.
    const idx = Array.from({ length: w.len }, (_, i) => start + i)
    const netOf = (i: number) => added[i]! + upgrades[i]! - lost[i]!
    const posMax = Math.max(...idx.map((i) => (shown("new") ? added[i]! : 0) + (shown("upgrades") ? upgrades[i]! : 0)), 0)
    const lostMax = Math.max(...idx.map((i) => lost[i]!))
    const top = Math.max(5000, Math.ceil(posMax / 5000) * 5000)
    const bottom = shown("lost") ? -Math.max(5000, Math.ceil(lostMax / 5000) * 5000) : 0
    const fit = fitDomain(bottom, top)
    const rows: FlowRow[] = idx.map((i, k) => {
      const before = i - w.len
      return {
        date: monthDate(i),
        index: k,
        added: added[i]!,
        upgrades: upgrades[i]!,
        lost: lost[i]!,
        net: netOf(i),
        prevNet: before >= 0 ? netOf(before) : null,
        prevDate: before >= 0 ? monthDate(before) : null,
        tNew: fit.to(shown("new") ? added[i]! : 0),
        tStack: fit.to((shown("new") ? added[i]! : 0) + (shown("upgrades") ? upgrades[i]! : 0)),
        tLost: fit.to(-lost[i]!)
      }
    })
    const ticks: number[] = []
    for (let t = bottom; t <= top; t += 5000) ticks.push(t)
    const tick = (n: number) => (n === 0 ? "$0" : `${n < 0 ? MINUS : ""}$${Math.abs(n) / 1000}K`)
    const last = w.len - 1
    const mid = Math.floor(last / 2)

    const stat = (id: string, label: string, value: string, delta: unknown, note: string, last = false) =>
      h.div
        .key(id)
        .attr("class", cn("flex flex-col px-5 py-3.5", !last && "border-r border-border"))
        .children(
          h.span.attr("class", "text-sm leading-5 text-muted-foreground").children(label),
          h.span
            .attr("class", "mt-1 text-[1.75rem] font-semibold leading-9 text-foreground")
            .children(RollingNumber(h, { key: `revenue-${id}`, text: value })),
          h.span.attr("class", "mt-1 flex items-center gap-2 text-xs text-muted-foreground").children(delta as never, note)
        )

    const prior = w.prior
    const noPrior = h.span.key("none").children("No earlier months")

    const chart = LineChart(h, {
      key: "revenue-explorer-chart",
      data: rows.map((r) => ({ ...r })),
      aspectRatio: "",
      className: "h-[18.4rem]",
      margin: { top: 8, right: 20, bottom: 30, left: 75 },
      yScaleDomainMax: fit.max,
      children: [
        Grid({ horizontal: true, rowTickValues: ticks.map((t) => fit.to(t)), strokeDasharray: "0", fadeHorizontal: false, strokeOpacity: 0.7 }),
        shown("new")
          ? FlowArea({ id: "new", dataKey: "tNew", color: BLUE, fillOpacity: 0.58, bottom: () => 0, top: (r) => r.added, fit: fit.to })
          : null,
        shown("upgrades")
          ? FlowArea({ id: "upgrades", dataKey: "tStack", color: GREEN, fillOpacity: 0.5, bottom: (r) => (shown("new") ? r.added : 0), top: (r) => (shown("new") ? r.added : 0) + r.upgrades, fit: fit.to })
          : null,
        shown("lost")
          ? FlowArea({ id: "lost", dataKey: "tLost", color: CORAL, fillOpacity: 0.55, bottom: () => 0, top: (r) => -r.lost, fit: fit.to })
          : null,
        model.earlier ? NetLines(fit.to) : null,
        XLabels([
          { index: 0, label: fmtMonthYear(rows[0]!.date), align: "start" },
          { index: mid, label: fmtMonthYear(rows[mid]!.date), align: "center" },
          { index: last, label: fmtMonthYear(rows[last]!.date), align: "end" }
        ]),
        YLabels(ticks.map((t) => ({ at: fit.to(t), label: tick(t) })), { className: "[&>span]:left-auto [&>span]:right-3" }),
        ChartTooltip({
          showDatePill: false,
          dotVariant: "ring",
          dotSize: 4.5,
          dotStrokeWidth: 1.5,
          content: (tipH, { point }) => {
            const r = point as unknown as FlowRow
            const netText = `Net ${fmtSignedUsd(r.net)}`
            const against = model.earlier && r.prevNet !== null ? `, against ${fmtSignedUsd(r.prevNet)} in ${fmtMonthYear(r.prevDate!)}` : ""
            return TipPanel(tipH, {
              title: fmtMonthYear(r.date),
              rows: [
                ...(shown("new") ? [{ label: "New", value: fmtSignedUsd(r.added), color: BLUE, line: "solid" as const }] : []),
                ...(shown("upgrades") ? [{ label: "Upgrades", value: fmtSignedUsd(r.upgrades), color: GREEN, line: "solid" as const }] : []),
                ...(shown("lost") ? [{ label: "Lost", value: fmtSignedUsd(-r.lost), color: CORAL, line: "solid" as const }] : [])
              ],
              footer: `${netText}${against}`
            })
          }
        }),
        ChartBridge({
          label: `Monthly revenue flows, ${fmtMonthYear(firstMonth)} to ${fmtMonthYear(lastMonth)}. Arrow keys read each month.`,
          onEvent: () => Message.Ignored(),
          announce: (point) => {
            const r = point as unknown as FlowRow
            return `${fmtMonthYear(r.date)}: new ${fmtUsd(r.added)}, upgrades ${fmtUsd(r.upgrades)}, lost ${fmtUsd(r.lost)}, net ${fmtSignedUsd(r.net)}`
          }
        })
      ]
    })

    // The brush's strip: all 24 months of revenue, with the window on top.
    const lo = Math.min(...mrr.slice(1))
    const hi = Math.max(...mrr.slice(1))
    const pts = mrr.slice(1).map((v, i) => [(i / (MONTHS - 1)) * 100, 92 - ((v - lo) / (hi - lo)) * 70] as const)
    const stripLine = `M ${pts.map(([px, py]) => `${px} ${py}`).join(" L ")}`
    const stripFill = `${stripLine} L 100 100 L 0 100 Z`
    const pct = (i: number) => `${(i / (MONTHS - 1)) * 100}%`
    const handle = (part: "start" | "end", index: number) =>
      h.div
        .key(part)
        .attr("data-part", part)
        .attr("role", "slider")
        .attr("tabindex", "0")
        .attr("aria-label", part === "start" ? "Start of range" : "End of range")
        .attr("aria-orientation", "horizontal")
        .attr("aria-valuemin", "0")
        .attr("aria-valuemax", String(MONTHS - 1))
        .attr("aria-valuenow", String(index))
        .attr("aria-valuetext", fmtMonthYear(monthDate(index)))
        .attr(
          "class",
          cn(
            "absolute top-1/2 h-7 w-2.5 -translate-y-1/2 cursor-ew-resize rounded-full border border-foreground/60 bg-background outline-none",
            "focus-visible:ring-2 focus-visible:ring-ring/70",
            part === "start" ? "-left-[5px]" : "-right-[5px]"
          )
        )
        .on(
          "keydown",
          ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
            const step = shift ? 3 : 1
            if (key === "ArrowLeft" || key === "ArrowDown") return Message.Nudged({ part, delta: -step })
            if (key === "ArrowRight" || key === "ArrowUp") return Message.Nudged({ part, delta: step })
            if (key === "Home") return Message.Nudged({ part, delta: -MONTHS })
            if (key === "End") return Message.Nudged({ part, delta: MONTHS })
            return undefined
          },
          { preventDefault: true }
        )

    const strip = h.div
      .key("strip")
      .attr("class", "ml-[75px] mr-5 mt-2")
      .children(
        h.div
          .attr("class", "relative h-14 cursor-pointer touch-none select-none")
          .onMount(BrushDrag({ start, end }))
          .children(
            h.svg
              .attr("viewBox", "0 0 100 100")
              .attr("preserveAspectRatio", "none")
              .attr("aria-hidden", "true")
              .attr("class", "absolute inset-0 size-full")
              .children(
                h.path.key("fill").attrs({ d: stripFill, fill: BLUE, "fill-opacity": "0.14" }),
                h.path.key("line").attrs({ d: stripLine, fill: "none", stroke: BLUE, "stroke-width": "1.25", "vector-effect": "non-scaling-stroke" })
              ),
            h.div
              .key("window")
              .attr("data-part", "body")
              .attr("role", "slider")
              .attr("tabindex", "0")
              .attr("aria-label", "Months shown")
              .attr("aria-valuemin", "0")
              .attr("aria-valuemax", String(MONTHS - 1))
              .attr("aria-valuenow", String(start))
              .attr("aria-valuetext", `${fmtMonthYear(firstMonth)} to ${fmtMonthYear(lastMonth)}`)
              .attr(
                "class",
                "absolute inset-y-0 cursor-grab rounded-md border border-foreground/40 bg-foreground/15 outline-none focus-visible:ring-2 focus-visible:ring-ring/70 active:cursor-grabbing"
              )
              .style({ left: pct(start), width: `${((end - start) / (MONTHS - 1)) * 100}%` })
              .on(
                "keydown",
                ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
                  const step = shift ? 3 : 1
                  if (key === "ArrowLeft" || key === "ArrowDown") return Message.Nudged({ part: "body", delta: -step })
                  if (key === "ArrowRight" || key === "ArrowUp") return Message.Nudged({ part: "body", delta: step })
                  if (key === "Home") return Message.Nudged({ part: "body", delta: -MONTHS })
                  if (key === "End") return Message.Nudged({ part: "body", delta: MONTHS })
                  return undefined
                },
                { preventDefault: true }
              )
              .children(handle("start", start), handle("end", end))
          ),
        h.div
          .attr("class", "mt-2 flex justify-between text-xs leading-none text-muted-foreground")
          .attr("aria-hidden", "true")
          .children(h.span.key("a").children(fmtMonthYear(monthDate(0))), h.span.key("b").children(fmtMonthYear(monthDate(MONTHS - 1))))
      )

    return MetricCard(h).attr("aria-labelledby", "revenue-explorer-title").children(
      MetricHeader(
        h,
        {
          id: "revenue-explorer-title",
          title: "Recurring revenue",
          subtitle: `${fmtMonthYear(firstMonth)} to ${fmtMonthYear(lastMonth)}, ${w.len} months`
        },
        RangePicker(h, {
          key: "revenue-explorer-range",
          label: "Range",
          options: [
            ...ranges.map((m) => ({ value: String(m), label: `${m}M` })),
            ...(active === "custom" ? [{ value: "custom", label: "Custom" }] : [])
          ],
          value: active,
          onChange: (value) => (value === "custom" ? Message.Ignored() : Message.PickedRange({ months: Number(value) }))
        })
      ),
      h.div
        .attr("class", "grid grid-cols-3 border-b border-border")
        .children(
          stat(
            "latest",
            "Latest month",
            fmtUsd(w.end),
            DeltaBadge(h, { pct: pctChange(w.end, w.start), good: "up" }),
            `since ${fmtMonthYear(firstMonth)}`
          ),
          stat(
            "added",
            "Added per month",
            fmtSignedUsd(w.perMonth),
            prior === null ? noPrior : DeltaBadge(h, { pct: pctChange(w.perMonth, prior.perMonth), good: "up" }),
            prior === null ? "" : "on the period before"
          ),
          stat(
            "lost",
            "Lost per month",
            fmtPct(w.churn, 1),
            prior === null ? noPrior : DeltaBadge(h, { pct: pctChange(w.churn, prior.churn), good: "down" }),
            prior === null ? "" : "on the period before",
            true
          )
        ),
      h.div
        .attr("class", "px-0 pb-5 pt-5")
        .children(
          h.div
            .attr("class", "flex items-center justify-between gap-4 px-5")
            .children(
              h.div
                .attr("class", "flex items-center gap-2")
                .attr("role", "group")
                .attr("aria-label", "Series")
                .children(
                  ...seriesInfo.map((s) =>
                    h.button
                      .key(s.id)
                      .attr("type", "button")
                      .attr("aria-pressed", shown(s.id) ? "true" : "false")
                      .attr(
                        "class",
                        cn(
                          "inline-flex h-10 items-center gap-2 rounded-full border border-border px-4 text-sm text-foreground outline-none transition-colors",
                          "hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring/60",
                          !shown(s.id) && "text-muted-foreground"
                        )
                      )
                      .on("click", Message.ToggledSeries({ id: s.id }))
                      .children(
                        h.span
                          .key("dot")
                          .attr("aria-hidden", "true")
                          .attr("class", cn("size-2 rounded-full border", shown(s.id) ? "border-transparent" : "bg-transparent"))
                          .style({ background: shown(s.id) ? s.color : "transparent", borderColor: s.color }),
                        s.label
                      )
                  )
                ),
              h.label
                .attr("class", "flex cursor-pointer items-center gap-3 text-sm text-muted-foreground")
                .children(
                  "Show earlier months",
                  Switch(h, {
                    key: "revenue-explorer-earlier",
                    checked: model.earlier,
                    onCheckedChange: (on) => Message.ToggledEarlier({ on }),
                    attrs: { "aria-label": "Show earlier months" }
                  })
                )
            ),
          h.p
            .attr("class", "mt-4 px-5 text-sm leading-5 text-muted-foreground")
            .attr("aria-live", "polite")
            .children(`Revenue ${w.end >= w.start ? "grew" : "fell"} from ${fmtUsd(w.start)} to ${fmtUsd(w.end)}.`),
          h.p
            .attr("class", "sr-only")
            .children(
              `Over ${w.len} months, new accounts added ${fmtUsd(w.sumAdded)}, upgrades added ${fmtUsd(w.sumUpgrades)}, and ${fmtUsd(w.sumLost)} was lost.`
            ),
          h.div.attr("class", "mt-2.5").children(chart),
          strip
        )
    )
  }
})

