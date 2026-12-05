import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"
import { flat } from "./chart-keys"
import { type RadialBuildInput, radialShell } from "./radial-shell"
import { defaultRadarColors, type RadarChild, type RadarCtx, type RadarData, type RadarMetric } from "./radar-context"
import { visxGroup } from "./visx-shapes"

export interface RadarChartProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Data array - each item represents a data series (polygon) */
  data: RadarData[]
  /** Metrics to display on the radar */
  metrics: RadarMetric[]
  /** Chart size in pixels. If not provided, uses parent container size */
  size?: number | undefined
  /** Number of concentric grid circles. Default: 5 */
  levels?: number | undefined
  /** Margin around the chart. Default: 60 */
  margin?: number | undefined
  /** Enable animations. Default: true */
  animate?: boolean | undefined
  /** Enter animation budget in ms. Default: 1100 */
  enterDurationMs?: number | undefined
  /** Scales stagger timing (1 = default). */
  staggerScale?: number | undefined
  /** Motion enter transition (spring or cubic-bezier tween). */
  enterTransition?: Transition | undefined
  /** Changes when motion settings change: replays enter animations. */
  motionReplayKey?: string | undefined
  /** Controlled hover state - index of hovered area */
  hoveredIndex?: number | null | undefined
  /** The owner's message when hover state changes (controlled or not) */
  onHoverChange?: ((index: number | null) => unknown) | undefined
  /** Additional class name for the container */
  className?: string | undefined
  /** Child components (RadarGrid, RadarAxis, RadarLabels, RadarArea) */
  children: ReadonlyArray<RadarChild | { kind: string; layer: string } | null | undefined | false>
}

type Child = RadarChild & { render?: ((h: AnyH, ctx: any, index: number) => unknown) | undefined }

function radarChartBody(h: AnyH, props: RadarChartProps, input: RadialBuildInput) {
  const {
    data,
    metrics,
    levels = 5,
    margin = 60,
    animate = true,
    enterDurationMs = 1100,
    staggerScale = 1,
    enterTransition,
    motionReplayKey = ""
  } = props
  // Use the smaller dimension
  const size = Math.min(input.width, input.height)
  // Early return if dimensions not ready
  if (size < 10) return null
  const radius = (size - margin * 2) / 2

  // Scale for converting values (0-100) to radius (d3's linear scale: range [0, radius], domain [0, 100])
  const yScale = (value: number) => (value / 100) * radius

  // Get angle for a metric index (rotated so first metric is at top)
  const getAngle = (metricIndex: number) => {
    const step = (Math.PI * 2) / metrics.length
    const angleOffset = -Math.PI / 2 // Rotate so first axis is at top
    return metricIndex * step + angleOffset
  }

  // Get x,y position for a metric at a given value
  const getPointPosition = (metricIndex: number, value: number) => {
    const angle = getAngle(metricIndex)
    const r = yScale(value)
    return { x: r * Math.cos(angle), y: r * Math.sin(angle) }
  }

  // Get color for a data index
  const getColor = (index: number) => {
    const item = data[index]
    if (item?.color) return item.color
    return defaultRadarColors[index % defaultRadarColors.length] as string
  }

  const ctx: RadarCtx = {
    id: h.id("radar", props.key),
    data,
    metrics,
    size,
    radius,
    levels,
    hoveredIndex: input.hoveredIndex,
    animate,
    enterDurationMs,
    staggerScale,
    enterTransition,
    motionReplayKey,
    getColor,
    getAngle,
    getPointPosition,
    yScale,
    msg: input.msg as never
  }

  const children = props.children.filter(Boolean) as Child[]
  const rendered = children.flatMap((child, i) => (child.render ? flat(child.render(h, ctx, i)) : []))

  return h.svg
    .attrs({ "aria-hidden": "true", height: String(size), width: String(size) })
    .style({ overflow: "visible" })
    .children(visxGroup(h, { left: size / 2, top: size / 2 }).children(rendered))
}

/**
 * `RadarChart(h, { key, data, metrics, size?, children: [RadarGrid(), RadarAxis(), RadarLabels(), RadarArea({ index: 0 })] })`.
 * Hover is controlled with `hoveredIndex` (and `onHoverChange` returns the
 * owner's message) or kept by the chart.
 */
export function RadarChart(h: AnyH, props: RadarChartProps) {
  return radialShell(h, {
    key: props.key,
    spec: {
      fixedSize: props.size,
      className: props.className ?? "",
      hoveredIndex: props.hoveredIndex,
      build: (bh, input) => radarChartBody(bh, props, input)
    },
    onHoverChange: props.onHoverChange
  })
}

export default RadarChart
