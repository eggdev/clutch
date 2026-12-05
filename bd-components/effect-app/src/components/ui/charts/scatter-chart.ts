import type { Transition } from "@/lib/motion"
import { DEFAULT_CHART_ENTER_TRANSITION } from "./animation"
import { type AnyH, type ChartChild, defaultScatterColors, type LineConfig, type Margin } from "./chart-context"
import type { ChartPhase } from "./chart-phase"
import type { ScatterProps } from "./scatter"
import { ScatterChartShell, type ScatterChartSpec } from "./scatter-chart-shell"
import { resolveScatterJitterConfig, type ScatterJitter } from "./scatter-jitter"

export interface ScatterChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Data array: each item should have a date field and numeric values */
  data: Record<string, unknown>[]
  /** Key in data for the x-axis (date). Default: "date" */
  xDataKey?: string
  /** Chart margins */
  margin?: Partial<Margin>
  /** Animation duration in milliseconds. Default: 1100 */
  animationDuration?: number
  /** CSS easing for clip-reveal. Default: cubic-bezier(0.85, 0, 0.15, 1) */
  animationEasing?: string
  enterTransition?: Transition
  revealSignature?: string
  /** Aspect ratio as "width / height". Default: "2 / 1" */
  aspectRatio?: string
  /** Additional class name for the container */
  className?: string
  /** Child components (Scatter, Grid, ChartTooltip, XAxis, etc.) */
  children: ReadonlyArray<ChartChild | null | undefined | false>
  /**
   * Spread points that share an x value (strip plot). Offsets are deterministic
   * (seeded), so points never jump between renders; tooltips show the original
   * values. `true` = `0.35` band steps horizontally. Default: off
   */
  jitter?: ScatterJitter
  /**
   * Format x-axis tick and date-pill labels, e.g. short month names for
   * monthly data. Default: "Jan 1"
   */
  formatXLabel?: (date: Date) => string
  /** Index of the legend item the pointer is over (owned by the demo / a `ChartLegend` sibling). */
  legendHoveredIndex?: number | null
  /** Fires on mount and when the reveal finishes. Returns the owner's message. */
  onPhaseChange?: (phase: ChartPhase) => unknown
}

const DEFAULT_MARGIN: Margin = { top: 40, right: 40, bottom: 40, left: 40 }

/** One config per `Scatter` child: series colour from the palette, `radius` as the stroke width. */
function extractScatterConfigs(children: ScatterChartProps["children"]): LineConfig[] {
  const configs: LineConfig[] = []
  let seriesIndex = 0
  for (const child of children) {
    if (!child) continue
    const props = child.props as ScatterProps | undefined
    if (child.kind !== "Scatter" || !props || !props.dataKey) continue
    const seriesColor = defaultScatterColors[seriesIndex % defaultScatterColors.length] ?? defaultScatterColors[0]
    configs.push({
      dataKey: props.dataKey,
      stroke: props.fill || props.stroke || seriesColor,
      strokeWidth: props.radius ?? 5,
      yAxisId: props.yAxisId
    })
    seriesIndex += 1
  }
  return configs
}

/** `ScatterChart(h, { key, data, children: [Grid(), Scatter({ dataKey }), XAxis(), ChartTooltip()] })`. */
export function ScatterChart(h: AnyH, props: ScatterChartProps) {
  const spec: ScatterChartSpec = {
    data: props.data,
    xDataKey: props.xDataKey ?? "date",
    margin: { ...DEFAULT_MARGIN, ...props.margin },
    animationDuration: props.animationDuration ?? 1100,
    animationEasing: props.animationEasing,
    enterTransition: props.enterTransition ?? DEFAULT_CHART_ENTER_TRANSITION,
    revealSignature: props.revealSignature ?? "",
    aspectRatio: props.aspectRatio ?? "2 / 1",
    className: props.className ?? "",
    lines: extractScatterConfigs(props.children),
    jitter: resolveScatterJitterConfig(props.jitter),
    formatXLabel: props.formatXLabel,
    children: props.children,
    legendHoveredIndex: props.legendHoveredIndex ?? null,
    id: props.key
  }
  const { onPhaseChange } = props
  return ScatterChartShell(h, {
    key: props.key,
    props: { spec },
    onEmit: { PhaseChanged: ({ phase }: { phase: string }) => onPhaseChange?.(phase as ChartPhase) }
  } as never)
}

export { Scatter, type ScatterProps } from "./scatter"
export type { ScatterJitter } from "./scatter-jitter"

export default ScatterChart
