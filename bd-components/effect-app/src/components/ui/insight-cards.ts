import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { behavior, rawSvg, shape } from "./_ai-shared.ts"
import { Liveline, type LivelinePoint, type LivelineSeries, type LivelineThemeMode } from "./_liveline.ts"

// InsightCards: embedded mini-visualizations in an "Insights N" carousel.
// This preserves Beautiful UI's Liveline charts, pointer scrub tooltips, metric
// toggle, and allocation inspector while adapting colors to the active design
// system's semantic tokens.
// Source: https://beautiful-ui-five.vercel.app/
//
// Usage:
//   InsightCards(h, { key: "insights" })
//   InsightCards(h, { key: "insights", label: "Insights", onPrompt: (prompt) => Asked({ prompt }) })
//
// The charts are `_liveline.ts` (a port of the `liveline` canvas chart). Both
// are paused snapshots: their data ends at the instant the module loaded.

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)"
const SNAPSHOT_END = Math.floor(Date.now() / 1000)

const FADE_CSS = "@keyframes bui-insight-fade { from { opacity: 0; } to { opacity: 1; } }"

const formatPercent = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(2)}%`
const formatMoney = (value: number) => `$${Math.round(value).toLocaleString("en-US")}`

const makePoints = (values: ReadonlyArray<number>, gap = 6): ReadonlyArray<LivelinePoint> =>
  values.map((value, index) => ({
    time: SNAPSHOT_END - (values.length - 1 - index) * gap,
    value
  }))

const COMPARE_DATA = {
  mint: makePoints([-2.9, -3.4, -3.05, -3.86, -3.52, -4.1, -3.82, -4.41]),
  pistachio: makePoints([0.22, 0.58, 0.42, 0.91, 0.76, 1.08, 0.96, 1.15])
}
const SPEND = makePoints([274, 289, 264, 307, 331, 1210, 1718, 2112], 7)
const USAGE = makePoints([18, 19, 17, 21, 22, 58, 81, 96], 7)

type Child = any

// ---------------------------------------------------------------------------
// The two behaviors the chart cards share. Each sends a message the card's own
// message type also has (same tag, same fields).
// ---------------------------------------------------------------------------

const ChartMessage = UiSchema.TaggedEnum({
  Theme: { dark: Schema.Boolean, accent: Schema.String, orange: Schema.String, red: Schema.String },
  Scrubbed: { index: Schema.NullOr(Schema.Number) }
})

/**
 * `useDarkMode` and `useChartColors`: the page's color scheme from the `dark`
 * class on `<html>`, and the chart tokens as the card computes them, again on
 * every change of the class or style of `<html>`.
 */
const ChartTheme = behavior("InsightChartTheme", {}, ({ node, send }) => {
  const update = () => {
    const styles = getComputedStyle(node)
    send(
      ChartMessage.Theme({
        dark: document.documentElement.classList.contains("dark"),
        accent: styles.getPropertyValue("--chart-1").trim() || "oklch(0.65 0.18 250)",
        orange: styles.getPropertyValue("--chart-4").trim() || "oklch(0.72 0.16 65)",
        red: styles.getPropertyValue("--destructive").trim() || "oklch(0.62 0.21 25)"
      }) as never
    )
  }
  update()
  const observer = new MutationObserver(update)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] })
  return () => observer.disconnect()
})

/**
 * `useScrubIndex`: the index of the point under the pointer, throttled to one
 * change per frame, and null when the pointer leaves, lifts or is cancelled.
 */
const Scrub = behavior(
  "InsightScrub",
  { pointCount: Schema.Number },
  ({ node, args, send }) => {
    let pointCount = args.pointCount
    let frame: number | null = null
    let queued: number | null = null
    const update = (event: PointerEvent) => {
      const rect = node.getBoundingClientRect()
      const progress = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
      queued = Math.round(progress * (pointCount - 1))
      if (frame !== null) return
      frame = requestAnimationFrame(() => {
        frame = null
        send(ChartMessage.Scrubbed({ index: queued }) as never)
      })
    }
    const clear = () => {
      queued = null
      if (frame !== null) cancelAnimationFrame(frame)
      frame = null
      send(ChartMessage.Scrubbed({ index: null }) as never)
    }
    node.addEventListener("pointerdown", update)
    node.addEventListener("pointermove", update)
    node.addEventListener("pointerleave", clear)
    node.addEventListener("pointercancel", clear)
    node.addEventListener("pointerup", clear)
    return Object.assign(
      () => {
        node.removeEventListener("pointerdown", update)
        node.removeEventListener("pointermove", update)
        node.removeEventListener("pointerleave", clear)
        node.removeEventListener("pointercancel", clear)
        node.removeEventListener("pointerup", clear)
        if (frame !== null) cancelAnimationFrame(frame)
      },
      { update: (next: { readonly pointCount: number }) => void (pointCount = next.pointCount) }
    )
  },
  { restart: "update" }
)

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

const Entity = <M>(h: Html.H<M>, name: string, color: string): Child =>
  h.span.attr("class", "inline-flex items-center gap-1 align-baseline font-medium text-foreground").children(
    h.span.attr("class", "inline-block size-2.5 rounded-full").style({ background: color }),
    `@${name}`
  )

const Mono = <M>(h: Html.H<M>, tone: "red" | "green", text: string): Child =>
  h.code
    .attr("class", cn("font-mono text-[0.7188rem]", tone === "red" ? "text-destructive" : "text-[color:var(--chart-2)]"))
    .children(text)

interface TooltipRow {
  readonly label: string
  readonly value: string
  readonly color: string
}

const ChartTooltip = <M>(h: Html.H<M>, rows: ReadonlyArray<TooltipRow>): Child =>
  h.div
    .attr(
      "class",
      "pointer-events-none min-w-[8.25rem] rounded-md border border-border bg-popover p-2 text-[0.6563rem] text-popover-foreground shadow-md"
    )
    .children(
      h.span.attr("class", "mb-1 block text-[0.625rem] text-muted-foreground").children("Today, 12:00"),
      rows.map((row) =>
        h.div
          .key(row.label)
          .attr("class", "flex items-center justify-between gap-3 py-0.5")
          .children(
            h.span
              .attr("class", "inline-flex items-center gap-1.5 text-muted-foreground")
              .children(h.span.attr("class", "size-1.5 rounded-full").style({ background: row.color }), row.label),
            h.strong.attr("class", "font-medium tabular-nums").children(row.value)
          )
      )
    )

/** The chart box: the pointer scrub, the guide line and the tooltip over the chart. */
const ScrubChart = <M>(
  h: Html.H<M>,
  options: { readonly pointCount: number; readonly index: number | null; readonly chart: Child; readonly tooltip: (index: number) => Child }
): Child => {
  const { pointCount, index, chart, tooltip } = options
  const position = index === null ? 0 : (index / (pointCount - 1)) * 100
  return h.div
    .attr("class", "relative h-[10.375rem] touch-pan-y")
    .onMount(Scrub({ pointCount }))
    .children(
      chart,
      index !== null
        ? h.span
          .key("guide")
          .attr("aria-hidden", "true")
          .attr("class", "pointer-events-none absolute inset-y-3 w-px -translate-x-1/2 bg-border")
          .style({ left: `${position}%` })
        : null,
      index !== null
        ? h.span
          .key("tooltip")
          .attr("class", "pointer-events-none absolute top-3 z-10 -translate-x-1/2")
          .style({ left: `${Math.min(Math.max(position, 28), 72)}%` })
          .children(tooltip(index))
        : null
    )
}

const ThemeFields = {
  dark: Schema.Boolean,
  accent: Schema.String,
  orange: Schema.String,
  red: Schema.String,
  scrub: Schema.NullOr(Schema.Number)
}

const initialTheme = {
  dark: false,
  accent: "oklch(0.65 0.18 250)",
  orange: "oklch(0.72 0.16 65)",
  red: "oklch(0.62 0.21 25)",
  scrub: null
}

const mode = (dark: boolean): LivelineThemeMode => (dark ? "dark" : "light")

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------

export const CompareCardComponent = Html.component({
  name: "InsightCompareCard",
  model: Schema.Struct(ThemeFields),
  message: ChartMessage
}).make({
  init: () => initialTheme,
  update: {
    Theme: ($, { dark, accent, orange, red }) => $.evolve({ dark, accent, orange, red }),
    Scrubbed: ($, { index }) => ($.model.scrub === index ? $.model : $.evolve({ scrub: index }))
  },
  view: (h, model) => {
    const data = COMPARE_DATA
    const latestMint = data.mint.at(-1)?.value ?? -4.41
    const latestPistachio = data.pistachio.at(-1)?.value ?? 1.15
    const series: ReadonlyArray<LivelineSeries> = [
      { id: "mint", label: "", data: data.mint, value: latestMint, color: model.orange },
      { id: "pistachio", label: "", data: data.pistachio, value: latestPistachio, color: model.accent }
    ]
    const summary = [
      { name: "Mint Chip", delta: formatPercent(latestMint), sub: "-$2,377.66", tone: "red" as const, color: model.orange },
      { name: "Pistachio", delta: formatPercent(latestPistachio), sub: "+$617.22", tone: "green" as const, color: model.accent }
    ]

    return h.div
      .attr("class", "min-h-[17.375rem] rounded-xl border border-border bg-card p-3")
      .onMount(ChartTheme({}))
      .children(
        h.div.attr("class", "flex items-center gap-4").children(
          summary.map((item) =>
            h.div
              .key(item.name)
              .attr("class", "flex-1")
              .children(
                h.span
                  .attr("class", "flex items-center gap-1.5 text-[0.7188rem] text-foreground/70")
                  .children(h.span.attr("class", "size-2 rounded-full").style({ background: item.color }), item.name),
                h.span
                  .attr(
                    "class",
                    cn(
                      "block text-[1.0625rem] font-semibold tracking-[-0.01em] tabular-nums",
                      item.tone === "red" ? "text-destructive" : "text-[color:var(--chart-2)]"
                    )
                  )
                  .children(item.delta),
                Mono(h, item.tone, item.sub)
              )
          )
        ),
        h.div.attr("class", "mt-2 overflow-hidden rounded-md border border-border bg-muted/40").children(
          h.div.attr("class", "flex items-center justify-between border-b border-border px-2.5 py-1.5").children(
            h.span.attr("class", "text-[0.6875rem] text-muted-foreground tabular-nums").children("Trend snapshot"),
            h.span
              .attr("class", "rounded-full bg-muted px-2 py-0.5 text-[0.6563rem] font-medium text-foreground/70")
              .children("Snapshot")
          ),
          ScrubChart(h, {
            pointCount: data.mint.length,
            index: model.scrub,
            tooltip: (index) =>
              ChartTooltip(h, [
                { label: "Mint Chip", value: formatPercent(data.mint[index]!.value), color: model.orange },
                { label: "Pistachio", value: formatPercent(data.pistachio[index]!.value), color: model.accent }
              ]),
            chart: Liveline(h, {
              key: "chart",
              data: [],
              value: 0,
              series,
              theme: mode(model.dark),
              grid: false,
              pulse: false,
              window: 42,
              paused: true,
              scrub: false,
              cursor: "default",
              lineWidth: 2.25,
              padding: { top: 24, right: 0, bottom: 22, left: 0 },
              formatValue: formatPercent
            })
          })
        )
      )
  }
})

const MetricMessage = UiSchema.TaggedEnum({
  Theme: { dark: Schema.Boolean, accent: Schema.String, orange: Schema.String, red: Schema.String },
  Scrubbed: { index: Schema.NullOr(Schema.Number) },
  Metric: { metric: Schema.String }
})

export const AnomalyCardComponent = Html.component({
  name: "InsightAnomalyCard",
  model: Schema.Struct({ ...ThemeFields, metric: Schema.String }),
  message: MetricMessage
}).make({
  init: () => ({ ...initialTheme, metric: "spend" }),
  update: {
    Theme: ($, { dark, accent, orange, red }) => $.evolve({ dark, accent, orange, red }),
    Scrubbed: ($, { index }) => ($.model.scrub === index ? $.model : $.evolve({ scrub: index })),
    Metric: ($, { metric }) => $.evolve({ metric })
  },
  view: (h, model) => {
    const metric = model.metric as "spend" | "usage"
    const data = metric === "spend" ? SPEND : USAGE
    const value = data.at(-1)?.value ?? (metric === "spend" ? 2112 : 96)
    const threshold = metric === "spend" ? "$2,112" : "82 kWh"
    const formatValue = (chartValue: number) =>
      metric === "spend" ? formatMoney(chartValue) : `${Math.round(chartValue)} kWh`

    return h.div
      .attr("class", "min-h-[17.375rem] rounded-xl border border-border bg-card p-3")
      .onMount(ChartTheme({}))
      .children(
        h.div.attr("class", "flex items-center justify-between").children(
          h.span.attr("class", "flex items-center gap-1.5 text-[0.75rem] font-medium text-foreground").children(
            rawSvg(
              h,
              {
                width: "12",
                height: "12",
                viewBox: "0 0 24 24",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "2.5",
                "stroke-linecap": "round",
                "stroke-linejoin": "round",
                class: "text-destructive",
                "aria-hidden": "true"
              },
              shape(h, "path", { d: "M12 19V5M5 12l7-7 7 7" })
            ),
            "High freezer spend"
          ),
          h.span
            .attr("class", "rounded-full bg-muted px-2 py-0.5 text-[0.6563rem] font-medium text-foreground/70")
            .children("Snapshot")
        ),
        h.div.attr("class", "mt-2 overflow-hidden rounded-md border border-border bg-muted/40").children(
          h.div.attr("class", "flex items-center justify-between border-b border-border px-2.5 py-1.5").children(
            h.span
              .attr("class", "text-[0.6875rem] text-muted-foreground tabular-nums")
              .children(model.scrub !== null ? formatValue(data[model.scrub]!.value) : `${threshold} threshold`),
            h.span.attr("class", "flex rounded-full bg-muted p-0.5").children(
              (["spend", "usage"] as const).map((item) =>
                h.button
                  .key(item)
                  .attr("type", "button")
                  .attr("aria-pressed", metric === item ? "true" : "false")
                  .on("click", MetricMessage.Metric({ metric: item }))
                  .attr(
                    "class",
                    cn(
                      "rounded-full px-2 py-0.5 text-[0.6563rem] font-medium transition-[background-color,color,box-shadow,transform] duration-fast active:scale-[0.96]",
                      metric === item ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    )
                  )
                  .children(item === "spend" ? "Spend" : "Usage")
              )
            )
          ),
          ScrubChart(h, {
            pointCount: data.length,
            index: model.scrub,
            tooltip: (index) =>
              ChartTooltip(h, [
                {
                  label: metric === "spend" ? "Spend" : "Usage",
                  value: formatValue(data[index]!.value),
                  color: model.red
                }
              ]),
            chart: Liveline(h, {
              key: "chart",
              data,
              value,
              theme: mode(model.dark),
              color: model.red,
              grid: true,
              scrub: false,
              fill: false,
              pulse: false,
              momentum: false,
              paused: true,
              window: 49,
              lineWidth: 2.25,
              cursor: "crosshair",
              padding: { top: 18, right: 0, bottom: 22, left: 0 },
              formatValue
            })
          })
        ),
        h.div.attr("class", "mt-1.5 flex items-baseline gap-2").children(
          h.span
            .attr("class", "text-[1.0625rem] font-semibold tracking-[-0.01em] text-foreground tabular-nums")
            .children(`${formatMoney(SPEND.at(-1)?.value ?? 2112)} spent`),
          Mono(h, "red", "+$1,834.66"),
          h.span.attr("class", "text-[0.6875rem] text-muted-foreground").children("vs 3 months")
        )
      )
  }
})

const SEGMENTS = [
  { name: "VAN", label: "Vanilla", pct: 72.5, amount: "$51,785", color: "var(--chart-4)" },
  { name: "CHOC", label: "Chocolate", pct: 22.8, amount: "$16,278", color: "var(--chart-3)" },
  { name: "MINT", label: "Mint", pct: 4.7, amount: "$3,357", color: "var(--chart-1)" }
] as const

const AllocationMessage = UiSchema.TaggedEnum({ Selected: { name: Schema.String } })

export const AllocationCardComponent = Html.component({
  name: "InsightAllocationCard",
  model: Schema.Struct({ selected: Schema.String }),
  message: AllocationMessage
}).make({
  init: () => ({ selected: SEGMENTS[0].name as string }),
  update: { Selected: ($, { name }) => $.evolve({ selected: name }) },
  view: (h, model) => {
    const selected = model.selected
    const active = SEGMENTS.find((segment) => segment.name === selected) ?? SEGMENTS[0]

    return h.div.attr("class", "min-h-[17.375rem] rounded-xl border border-border bg-card p-3").children(
      h.span.attr("class", "flex items-center gap-1.5 text-[0.75rem] font-medium text-foreground").children(
        h.span
          .attr("class", "flex size-3.5 items-center justify-center rounded-full text-[0.5rem] font-bold text-background")
          .style({ background: "var(--chart-4)" })
          .children("V"),
        "Vanilla allocation"
      ),
      h.span
        .attr("class", "mt-1 block text-[1.25rem] font-semibold tracking-[-0.01em] text-foreground tabular-nums")
        .children(active.amount),
      h.div
        .attr("class", "mt-3 flex h-9 gap-0.5 overflow-hidden rounded-full bg-muted p-0.5")
        .attr("role", "group")
        .attr("aria-label", "Allocation segments")
        .children(
          SEGMENTS.map((segment) => {
            const on = selected === segment.name
            return h.button
              .key(segment.name)
              .attr("type", "button")
              .attr("aria-pressed", on ? "true" : "false")
              .attr("aria-label", `${segment.label}: ${segment.pct}%`)
              .on("click", AllocationMessage.Selected({ name: segment.name }))
              .attr("class", "relative h-full overflow-hidden rounded-full transition-[opacity,transform,box-shadow] duration-slow active:scale-[0.98]")
              .style({
                width: `${segment.pct}%`,
                background: segment.color,
                opacity: on ? "1" : "0.58",
                ...(on ? { boxShadow: "inset 0 0 0 1px oklch(1 0 0 / 0.22)" } : {}),
                transitionTimingFunction: EASE
              })
              .children(
                h.span
                  .attr("class", "absolute inset-y-1 left-1 rounded-full transition-[width,opacity] duration-500")
                  .style({
                    width: on ? "calc(100% - 8px)" : "0%",
                    opacity: on ? "1" : "0",
                    background: "oklch(1 0 0 / 0.2)",
                    transitionTimingFunction: EASE
                  })
              )
          })
        ),
      h.div.attr("class", "mt-2 flex items-center gap-1.5").children(
        SEGMENTS.map((segment) =>
          h.button
            .key(segment.name)
            .attr("type", "button")
            .attr("aria-pressed", selected === segment.name ? "true" : "false")
            .on("click", AllocationMessage.Selected({ name: segment.name }))
            .attr(
              "class",
              cn(
                "flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[0.6875rem] transition-[background-color,color,transform] duration-fast active:scale-[0.96]",
                selected === segment.name ? "bg-muted text-foreground" : "text-foreground/70 hover:bg-accent hover:text-foreground"
              )
            )
            .children(
              h.span.attr("class", "size-1.5 rounded-full").style({ background: segment.color }),
              `${segment.name} `,
              h.span.attr("class", "tabular-nums").children(`${segment.pct}%`)
            )
        )
      ),
      h.div.attr("class", "mt-3 min-h-16 rounded-md border border-border bg-muted/40 px-2.5 py-2").children(
        h.span.attr("class", "block text-[0.7188rem] font-medium text-foreground").children(active.label),
        h.span
          .attr("class", "mt-1 block text-[0.6875rem] leading-relaxed text-muted-foreground")
          .children(
            "Contribution snapshot across current inventory value. Segment selection changes the inspected group without moving the card."
          )
      )
    )
  }
})

// ---------------------------------------------------------------------------
// The carousel
// ---------------------------------------------------------------------------

interface Page {
  readonly key: string
  readonly pill: string
  readonly prose: <M>(h: Html.H<M>) => ReadonlyArray<Child>
  readonly card: <M>(h: Html.H<M>, key: string) => Child
}

const PAGES: ReadonlyArray<Page> = [
  {
    key: "compare",
    prose: (h) => [
      "The worst performer in your ",
      Entity(h, "Creamery", "var(--chart-4)"),
      " is Rocky Road, down ",
      Mono(h, "red", "-6%"),
      " or ",
      Mono(h, "red", "-$2,453.44"),
      "."
    ],
    card: (h, key) => CompareCardComponent(h as any, { key }),
    pill: "Should I rebalance flavors?"
  },
  {
    key: "anomaly",
    prose: (h) => [
      "Unusually high freezer bill on ",
      h.span.attr("class", "font-medium text-foreground").children("Dec 13"),
      ": ",
      Mono(h, "red", "+$1,834.66"),
      " above your average."
    ],
    card: (h, key) => AnomalyCardComponent(h as any, { key }),
    pill: "Get tips on cutting freezer costs"
  },
  {
    key: "allocation",
    prose: (h) => [
      "You're heavily invested in ",
      Entity(h, "Vanilla", "var(--chart-4)"),
      ", and it's ",
      h.span.attr("class", "font-medium text-foreground").children("72.5%"),
      " of your case."
    ],
    card: (h, key) => AllocationCardComponent(h as any, { key }),
    pill: "If we look at seasonals, what changes?"
  }
]

const InsightMessage = UiSchema.TaggedEnum({
  Moved: { direction: Schema.Number },
  Prompted: { prompt: Schema.String }
})

const InsightEvents = UiSchema.TaggedEnum({ Prompt: { prompt: Schema.String } })

const ARROWS = ["M15 18l-6-6 6-6", "M9 6l6 6-6 6"] as const

export const InsightCardsComponent = Html.component({
  name: "InsightCards",
  props: Schema.Struct({ label: Schema.String, uid: Schema.String, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({ page: Schema.Number }),
  message: InsightMessage,
  events: InsightEvents
}).make({
  init: () => ({ page: 0 }),
  update: {
    Moved: ($, { direction }) => $.evolve({ page: ($.model.page + direction + PAGES.length) % PAGES.length }),
    Prompted: ($, { prompt }) => $.emit(InsightEvents.Prompt({ prompt }))
  },
  view: (h, model) => {
    const { label, uid, className } = h.props
    const { key, prose, card, pill } = PAGES[model.page]!

    return h.div.attr("class", cn("min-h-[25.5rem] w-full max-w-[21.5rem]", className)).children(
      h.div.attr("class", "flex items-center justify-between").children(
        h.span.attr("class", "flex items-baseline gap-1.5").children(
          h.span.attr("class", "text-[0.8125rem] font-semibold text-foreground").children(label),
          h.span.attr("class", "text-[0.8125rem] text-muted-foreground tabular-nums").children(String(PAGES.length))
        ),
        h.span.attr("class", "flex items-center gap-0.5").children(
          ARROWS.map((path, index) =>
            h.button
              .key(path)
              .attr("type", "button")
              .attr("aria-label", index === 0 ? "Previous insight" : "Next insight")
              .on("click", InsightMessage.Moved({ direction: index === 0 ? -1 : 1 }))
              .attr(
                "class",
                "flex size-6 items-center justify-center rounded-[0.375rem] text-muted-foreground transition-[background-color,color,transform] duration-fast hover:bg-accent hover:text-foreground active:scale-[0.96]"
              )
              .children(
                rawSvg(
                  h,
                  {
                    width: "13",
                    height: "13",
                    viewBox: "0 0 24 24",
                    fill: "none",
                    stroke: "currentColor",
                    "stroke-width": "2.2",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round",
                    "aria-hidden": "true"
                  },
                  shape(h, "path", { d: path })
                )
              )
          )
        )
      ),
      h.div
        .key(key)
        .style({ animation: "bui-insight-fade 250ms ease-out both" })
        .children(
          h.p.attr("class", "mt-1.5 text-[0.7813rem] leading-relaxed text-foreground/70").children(prose(h)),
          h.div.attr("class", "mt-2").children(card(h, `${uid}-${key}`)),
          h.button
            .attr("type", "button")
            .on("click", InsightMessage.Prompted({ prompt: pill }))
            .attr(
              "class",
              "mt-2 rounded-full border border-border bg-card px-3 py-1.5 text-left text-[0.75rem] text-foreground shadow-sm transition-colors duration-fast hover:bg-accent"
            )
            .children(pill)
        ),
      h.el("style").children(FADE_CSS)
    )
  }
})

export interface InsightCardsOptions<M> {
  /** Tells two in one view apart. */
  readonly key?: string | undefined
  readonly label?: string | undefined
  readonly className?: string | undefined
  /** The suggested-prompt pill under the card was clicked. */
  readonly onPrompt?: ((prompt: string) => M | undefined) | undefined
}

const InsightCards = <M>(h: Html.H<M>, options: InsightCardsOptions<M> = {}) =>
  InsightCardsComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      label: options.label ?? "Insights",
      uid: h.id("insight-cards", options.key),
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: { Prompt: ({ prompt }) => options.onPrompt?.(prompt) }
  })

export { InsightCards }
