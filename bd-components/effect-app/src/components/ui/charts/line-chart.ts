import type { Transition } from "@/lib/motion"
import type { AnyH, ChartChild, Margin } from "./chart-context"
import { type ChartPhase, type ChartStatus, DEFAULT_CHART_STATUS, DEFAULT_Y_DOMAIN_TWEEN_MS } from "./chart-phase"
import { useStaticChartPreview } from "./static-chart-preview-context"
import { TimeSeriesChart, type TimeSeriesChartSpec } from "./time-series-chart-shell"

export interface LineChartProps {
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
  /** Aspect ratio as "width / height". Default: "2 / 1". Omit to fill a sized parent. */
  aspectRatio?: string
  /** Additional class name for the container */
  className?: string
  /** Loading vs ready: drives chart phase and loading chrome. Default: `"ready"`. */
  status?: ChartStatus
  /** Centered shimmer label while loading. */
  loadingLabel?: string
  /** Animate y-domain over this duration (ms) on status transitions. Default: 500. */
  yDomainTweenDuration?: number
  /** Animate y-domain when status or target domain changes. Default: true */
  yDomainTween?: boolean
  /** Visible x-domain for brush zoom. */
  xDomain?: [Date, Date]
  /** Full dataset length for x-scale padding when `xDomain` is set. */
  xDomainSlotCount?: number
  tweenYDomainOnXDomainChange?: boolean
  /** Fixed y-domain max for single-axis charts: `[0, yScaleDomainMax * 1.1]`. */
  yScaleDomainMax?: number
  /** Inline container styles (e.g. fixed height for brush strip). */
  style?: Record<string, string>
  /** Index of the legend item the pointer is over (owned by the demo / a `ChartLegend` sibling). */
  legendHoveredIndex?: number | null
  /** Fires on mount and when the internal chart phase changes. Returns the owner's message (like `ChartLegend`'s `onHover`). */
  onPhaseChange?: (phase: ChartPhase) => unknown
  /** Child components (Line, Grid, ChartTooltip, ...). */
  children: ReadonlyArray<ChartChild | null | undefined | false>
}

export const DEFAULT_MARGIN: Margin = { top: 40, right: 40, bottom: 40, left: 40 }

/** Builds the shell spec from `LineChart` / `AreaChart`-style props. */
export function timeSeriesSpec(props: LineChartProps, clipPathId: string): TimeSeriesChartSpec {
  return {
    data: props.data,
    xDataKey: props.xDataKey ?? "date",
    margin: { ...DEFAULT_MARGIN, ...props.margin },
    animationDuration: props.animationDuration ?? 1100,
    animationEasing: props.animationEasing,
    enterTransition: props.enterTransition,
    revealSignature: props.revealSignature ?? "",
    aspectRatio: props.aspectRatio ?? "2 / 1",
    className: props.className ?? "",
    style: props.style,
    status: props.status ?? DEFAULT_CHART_STATUS,
    loadingLabel: props.loadingLabel,
    yDomainTweenDuration: props.yDomainTweenDuration ?? DEFAULT_Y_DOMAIN_TWEEN_MS,
    yDomainTween: props.yDomainTween ?? true,
    xDomain: props.xDomain,
    xDomainSlotCount: props.xDomainSlotCount,
    tweenYDomainOnXDomainChange: props.tweenYDomainOnXDomainChange ?? false,
    yScaleDomainMax: props.yScaleDomainMax,
    children: props.children,
    clipPathId,
    legendHoveredIndex: props.legendHoveredIndex ?? null,
    staticPreview: useStaticChartPreview(),
    id: props.key
  }
}

/**
 * The shell for `LineChart` / `AreaChart`: its events become the owner's
 * messages (`onPhaseChange`, and each series' `onLoadingPulseCycleComplete`).
 */
export function timeSeriesChart(h: AnyH, props: LineChartProps, clipPathId: string) {
  const { onPhaseChange } = props
  const pulseOwners = props.children.flatMap((child) => (child && child.onPulseCycle && child.series ? [child] : []))
  return TimeSeriesChart(h, {
    key: props.key,
    props: { spec: timeSeriesSpec(props, clipPathId) },
    onEmit: {
      PhaseChanged: ({ phase }: { phase: string }) => onPhaseChange?.(phase as ChartPhase),
      PulseCycle: ({ dataKey }: { dataKey: string }) =>
        pulseOwners.find((child) => child.series?.dataKey === dataKey)?.onPulseCycle?.(),
      ChildEvent: ({ id, payload }: { id: string; payload: unknown }) =>
        props.children.find((child): child is ChartChild => !!child && child.kind === id && !!child.onEvent)?.onEvent?.(payload)
    }
  } as never)
}

/** `LineChart(h, { key, data, children: [Grid(), Line({ dataKey }), XAxis(), ChartTooltip()] })`. */
export function LineChart(h: AnyH, props: LineChartProps) {
  return timeSeriesChart(h, props, "chart-grow-clip")
}

export default LineChart
