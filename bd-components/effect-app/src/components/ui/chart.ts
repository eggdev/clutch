import { cn } from "@/lib/utils"

import {
  ChartCanvas,
  type ChartElement,
  Legend,
  type LegendContentContext,
  Tooltip,
  type TooltipContentContext
} from "./_charts/index.ts"

// Chart: recharts-based
// Uses bg-background, border-border, rounded-[0.625rem]
//
// The shadcn chart API on the chart engine in `_charts/`. `ChartContainer`
// takes the chart spec (`AreaChart(...)`, `BarChart(...)`) where the React
// version takes recharts children; `ChartTooltipContent(options)` and
// `ChartLegendContent(options)` return the `content` function the
// `ChartTooltip` and `ChartLegend` elements take.

export type ChartConfig = {
  [k in string]: {
    /** A string, or a builder callback `(h) => content`. */
    label?: string | ((h: any) => any)
    /** An icon: `(h) => Icon(h, TrendingUp, {})`. */
    icon?: (h: any) => any
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<"light" | "dark", string> }
  )
}

export interface ChartContainerOptions {
  /** Tells two charts in one view apart; becomes the `useId` of the original. */
  readonly key?: string | undefined
  readonly id?: string | undefined
  readonly config: ChartConfig
  readonly className?: string | undefined
  /** The chart spec: `AreaChart(...)`, `BarChart(...)`. */
  readonly chart: ChartElement
}

const ChartContainer = (h: any, options: ChartContainerOptions) => {
  const { id, className, config, chart } = options
  const canvas = ChartCanvas(h, { key: options.key, chart, config })
  const uniqueId: string = h.id("chart-container", options.key)
  const chartId = `chart-${id || uniqueId.replace(/:/g, "")}`
  const css = Object.entries(config)
    .map(([k, v]) => {
      const c = v as { color?: string; theme?: Record<string, string> }
      const light = c.color ?? c.theme?.light
      const dark = c.theme?.dark
      return (
        (light ? `[data-chart="${chartId}"]{--color-${k}:${light};}` : "") +
        (dark ? `.dark [data-chart="${chartId}"]{--color-${k}:${dark};}` : "")
      )
    })
    .join("")
  return h.div
    .attr("data-chart", chartId)
    .attr(
      "class",
      cn(
        "flex aspect-video justify-center text-xs",
        "[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground",
        "[&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50",
        "[&_.recharts-curve.recharts-tooltip-cursor]:stroke-border",
        "[&_.recharts-dot[stroke='#fff']]:stroke-transparent",
        "[&_.recharts-layer]:outline-none",
        "[&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border",
        "[&_.recharts-radial-bar-background-sector]:fill-muted",
        "[&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted",
        "[&_.recharts-reference-line_[stroke='#ccc']]:stroke-border",
        "[&_.recharts-sector[stroke='#fff']]:stroke-transparent",
        "[&_.recharts-sector]:outline-none",
        "[&_.recharts-surface]:outline-none [&_.recharts-surface]:overflow-visible",
        className
      )
    )
    .children(h.el("style").children(css), canvas)
}

const ChartTooltip = Tooltip

export interface ChartTooltipContentOptions {
  readonly className?: string | undefined
  readonly hideLabel?: boolean | undefined
  readonly hideIndicator?: boolean | undefined
  readonly indicator?: "line" | "dot" | "dashed" | undefined
  readonly nameKey?: string | undefined
  readonly labelKey?: string | undefined
  /** Accepted and ignored, as the original ignores it. */
  readonly labelFormatter?: unknown
  readonly formatter?: unknown
  readonly color?: unknown
}

const textOf = (h: any, value: unknown): any =>
  typeof value === "function" ? (value as (h: any) => any)(h) : typeof value === "number" ? String(value) : value

const ChartTooltipContent = (options: ChartTooltipContentOptions = {}) => (ctx: TooltipContentContext) => {
  const { h, active, payload, label, config } = ctx
  const { className, hideLabel = false, hideIndicator = false, indicator = "dot", nameKey, labelKey } = options
  const cfg = config as Record<string, { label?: any }> | undefined
  if (!active || !payload?.length) return null

  const tooltipLabel = labelKey ? cfg?.[labelKey]?.label ?? label : label

  return h.div
    .attr(
      "class",
      cn(
        "rounded-[0.625rem] border border-border bg-background px-3 py-2 shadow-[0_0.25rem_1rem_0_oklch(0_0_0/0.08)] text-xs",
        className
      )
    )
    .children(
      !hideLabel && tooltipLabel !== undefined && tooltipLabel !== "" &&
        h.div.attr("class", "mb-1 font-medium text-foreground").children(typeof tooltipLabel === "function" ? textOf(h, tooltipLabel) : String(tooltipLabel)),
      h.div.attr("class", "grid gap-1").children(
        payload.map((item: any, i: number) => {
          const itemPayload = item.payload as Record<string, any> | undefined
          const key = nameKey ? String(itemPayload?.[nameKey] ?? item.name ?? i) : String(item.name ?? item.dataKey ?? i)
          const itemColor = item.color ?? itemPayload?.fill
          const itemLabel = cfg?.[key]?.label ?? item.name
          return h.div.attr("class", "flex items-center justify-between gap-3").children(
            h.span.attr("class", "flex items-center gap-1.5 text-muted-foreground").children(
              !hideIndicator &&
                h.span
                  .attr(
                    "class",
                    cn(
                      "shrink-0",
                      indicator === "line"
                        ? "h-2.5 w-0.5 rounded-full"
                        : indicator === "dashed"
                        ? "h-2.5 w-0 border-l-[0.0938rem] border-dashed"
                        : "size-2 rounded-[0.125rem]"
                    )
                  )
                  .style(indicator === "dashed" ? { borderColor: itemColor } : { background: itemColor }),
              textOf(h, itemLabel)
            ),
            h.span.attr("class", "font-medium tabular-nums text-foreground").children(
              typeof item.value === "number" ? item.value.toLocaleString() : item.value
            )
          )
        })
      )
    )
}

const ChartLegend = Legend

export interface ChartLegendContentOptions {
  readonly className?: string | undefined
  readonly hideIcon?: boolean | undefined
  readonly nameKey?: string | undefined
}

const ChartLegendContent = (options: ChartLegendContentOptions = {}) => (ctx: LegendContentContext) => {
  const { h, payload, config } = ctx
  const verticalAlign = ctx.verticalAlign ?? "bottom"
  const { hideIcon = false, nameKey } = options
  // Recharts clones the legend content with the legend's own props, so the legend's `className` wins.
  const className = ctx.props?.className ?? options.className
  if (!payload?.length) return null

  return h.div
    .attr(
      "class",
      cn(
        "flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground",
        verticalAlign === "top" ? "pb-3" : "pt-3",
        className
      )
    )
    .children(
      payload.map((item: any, index: number) => {
        const itemPayload = new Map(Object.entries(item.payload ?? {}))
        const key = String(
          nameKey ? itemPayload.get(nameKey) ?? item.dataKey ?? item.value ?? index : item.dataKey ?? item.value ?? index
        )
        const itemConfig = config?.[key]
        const icon = itemConfig?.icon
        return h.div.attr("class", "flex items-center gap-1.5").children(
          icon && !hideIcon
            ? icon(h)
            : h.span.attr("class", "size-2 shrink-0 rounded-[0.125rem]").style({ backgroundColor: item.color }),
          textOf(h, itemConfig?.label ?? item.value)
        )
      })
    )
}

export { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent }
