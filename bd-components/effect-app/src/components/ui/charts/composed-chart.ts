/**
 * `ComposedChart`: a time-series chart that mixes `SeriesBar`, `Line` and
 * `Area` children. It is the time-series shell with `spec.composed` set, which
 * adds the bar layout to the chart context (`ctx.composed`), merges series that
 * share a dataKey (Area + Line, the later wins), stacks the bars when
 * `stacked`, and pads the reveal clip by the bar group's half width.
 */
import type { Transition } from "@/lib/motion"
import type { AnyH, ChartChild, Margin } from "./chart-context"
import { type ChartPhase, DEFAULT_CHART_STATUS, DEFAULT_Y_DOMAIN_TWEEN_MS } from "./chart-phase"
import { DEFAULT_MARGIN } from "./line-chart"
import { useStaticChartPreview } from "./static-chart-preview-context"
import { TimeSeriesChart, type TimeSeriesChartSpec } from "./time-series-chart-shell"

export interface ComposedChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Data array: each row typically has a date and multiple numeric series */
  data: Record<string, unknown>[]
  /** Key for the x-axis (time). Default: "date" */
  xDataKey?: string
  margin?: Partial<Margin>
  animationDuration?: number
  animationEasing?: string
  enterTransition?: Transition
  /** Signature of motion URL state: triggers reveal replay when it changes. */
  revealSignature?: string
  aspectRatio?: string
  className?: string
  /** Target bar width in px (Recharts-style `barSize`). */
  barSize?: number
  /** Maximum bar width in px (`maxBarSize`). */
  maxBarSize?: number
  /** Gap between grouped `SeriesBar` series in px. Default: 4 */
  barGap?: number
  /** Stack `SeriesBar` segments in child order at each x (line/area are not stacked). */
  stacked?: boolean
  /** Gap in px between stacked segments. Default: 0 */
  stackGap?: number
  /** Index of the legend item the pointer is over (owned by a `ChartLegend` sibling). */
  legendHoveredIndex?: number | null
  onPhaseChange?: (phase: ChartPhase) => unknown
  children: ReadonlyArray<ChartChild | null | undefined | false>
}

/** `ComposedChart(h, { key, data, children: [Grid(), SeriesBar({ dataKey }), Line({ dataKey }), XAxis(), ChartTooltip()] })`. */
export function ComposedChart(h: AnyH, props: ComposedChartProps) {
  const spec: TimeSeriesChartSpec = {
    data: props.data,
    xDataKey: props.xDataKey ?? "date",
    margin: { ...DEFAULT_MARGIN, ...props.margin },
    animationDuration: props.animationDuration ?? 1100,
    animationEasing: props.animationEasing,
    enterTransition: props.enterTransition,
    revealSignature: props.revealSignature ?? "",
    aspectRatio: props.aspectRatio ?? "2 / 1",
    className: props.className ?? "",
    status: DEFAULT_CHART_STATUS,
    yDomainTweenDuration: DEFAULT_Y_DOMAIN_TWEEN_MS,
    yDomainTween: true,
    tweenYDomainOnXDomainChange: false,
    children: props.children,
    clipPathId: "composed-chart-grow-clip",
    legendHoveredIndex: props.legendHoveredIndex ?? null,
    staticPreview: useStaticChartPreview(),
    id: props.key,
    composed: {
      barSize: props.barSize,
      maxBarSize: props.maxBarSize,
      barGap: props.barGap ?? 4,
      stacked: props.stacked ?? false,
      stackGap: props.stackGap ?? 0
    }
  }
  return TimeSeriesChart(h, {
    key: props.key,
    props: { spec },
    onEmit: {
      PhaseChanged: ({ phase }: { phase: string }) => props.onPhaseChange?.(phase as ChartPhase),
      PulseCycle: ({ dataKey }: { dataKey: string }) =>
        (props.children.find((child) => child && child.onPulseCycle && child.series?.dataKey === dataKey) as ChartChild | undefined)
          ?.onPulseCycle?.(),
      ChildEvent: ({ id, payload }: { id: string; payload: unknown }) =>
        (props.children.find((child) => child && child.kind === id && child.onEvent) as ChartChild | undefined)?.onEvent?.(payload)
    }
  } as never)
}

export default ComposedChart
