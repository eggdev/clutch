/**
 * `CandlestickChart`: OHLC candles on a time scale. It is the time-series shell
 * with `spec.candlestick` set: the time scale is padded by half a slot, the
 * y-domain is the low..high extent plus 5%, the series are not clipped by the
 * enter reveal (each candle animates itself) and the y-domain does not tween.
 */
import type { Transition } from "@/lib/motion"
import type { AnyH, ChartChild, Margin } from "./chart-context"
import { type ChartPhase, DEFAULT_CHART_STATUS } from "./chart-phase"
import { DEFAULT_MARGIN } from "./line-chart"
import { useStaticChartPreview } from "./static-chart-preview-context"
import { TimeSeriesChart, type TimeSeriesChartSpec } from "./time-series-chart-shell"

export interface OHLCDataPoint {
  date: Date
  open: number
  high: number
  low: number
  close: number
}

export interface CandlestickChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** OHLC data array */
  data: ReadonlyArray<OHLCDataPoint>
  /** Key in data for the x-axis (date). Default: "date" */
  xDataKey?: string
  margin?: Partial<Margin>
  /** Animation duration in milliseconds. Default: 1100 */
  animationDuration?: number
  /** Motion enter transition (spring or cubic-bezier tween). */
  enterTransition?: Transition
  /** Signature of motion URL state: triggers enter replay when it changes. */
  revealSignature?: string
  /** Aspect ratio as "width / height". Default: "2 / 1" */
  aspectRatio?: string
  className?: string
  style?: Record<string, string>
  /** Gap between candles as fraction of slot width (0-1). Default: 0.2. Ignored when candleWidth is set. */
  candleGap?: number
  /** Fixed candle body width in pixels. If set, overrides candleGap. */
  candleWidth?: number
  /** When set, the x scale uses this domain instead of deriving it from data. */
  xDomain?: [Date, Date]
  /** When xDomain is set, the number of slots for scale padding (e.g. full data length). */
  xDomainSlotCount?: number
  /** Index of the legend item the pointer is over (owned by a `ChartLegend` sibling). */
  legendHoveredIndex?: number | null
  onPhaseChange?: (phase: ChartPhase) => unknown
  children: ReadonlyArray<ChartChild | null | undefined | false>
}

/** The default vertical gradients for positive/negative candles. */
const candlestickDefs = (): ChartChild => ({
  kind: "CandlestickDefs",
  layer: "defs",
  render: (h) => {
    const gradient = (id: string, color: string) =>
      h
        .el("linearGradient")
        .attrs({ id, x1: "0", x2: "0", y1: "1", y2: "0" })
        .key(id)
        .children(
          h.el("stop").attrs({ offset: "0%", "stop-color": color }).key("a"),
          h.el("stop").attrs({ offset: "100%", "stop-color": color }).key("b")
        )
    return [
      gradient("candlestick-positive", "var(--chart-positive, var(--chart-positive, var(--chart-2)))"),
      gradient("candlestick-negative", "var(--chart-negative, var(--chart-negative, var(--destructive)))")
    ]
  }
})

/** `CandlestickChart(h, { key, data, children: [Grid(), Candlestick(), XAxis(), ChartTooltip()] })`. */
export function CandlestickChart(h: AnyH, props: CandlestickChartProps) {
  const children: ReadonlyArray<ChartChild | null | undefined | false> = [candlestickDefs(), ...props.children]
  const spec: TimeSeriesChartSpec = {
    data: props.data as unknown as Record<string, unknown>[],
    xDataKey: props.xDataKey ?? "date",
    margin: { ...DEFAULT_MARGIN, ...props.margin },
    animationDuration: props.animationDuration ?? 1100,
    enterTransition: props.enterTransition,
    revealSignature: props.revealSignature ?? "",
    aspectRatio: props.aspectRatio ?? "2 / 1",
    className: props.className ?? "",
    style: props.style,
    status: DEFAULT_CHART_STATUS,
    yDomainTweenDuration: 0,
    yDomainTween: false,
    xDomain: props.xDomain,
    xDomainSlotCount: props.xDomainSlotCount,
    tweenYDomainOnXDomainChange: false,
    children,
    clipPathId: "candlestick-chart-clip",
    legendHoveredIndex: props.legendHoveredIndex ?? null,
    staticPreview: useStaticChartPreview(),
    id: props.key,
    candlestick: { candleGap: props.candleGap ?? 0.2, candleWidth: props.candleWidth }
  }
  return TimeSeriesChart(h, {
    key: props.key,
    props: { spec },
    onEmit: {
      PhaseChanged: ({ phase }: { phase: string }) => props.onPhaseChange?.(phase as ChartPhase),
      PulseCycle: () => undefined,
      ChildEvent: ({ id, payload }: { id: string; payload: unknown }) =>
        (children.find((child) => child && child.kind === id && child.onEvent) as ChartChild | undefined)?.onEvent?.(payload)
    }
  } as never)
}

export default CandlestickChart
