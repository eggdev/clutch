import type { AnyH, Margin } from "./chart-context"
import type { LoadingStyle } from "./chart-phase"
import { DEFAULT_SKELETON_DATA_KEY, DEFAULT_SKELETON_POINT_COUNT, generateChartSkeletonData } from "./generate-chart-skeleton-data"
import { Grid } from "./grid"
import { Line } from "./line"
import { LineChart } from "./line-chart"
import { curveNatural } from "./visx-shapes"

export const DEFAULT_LOADING_STROKE = "var(--foreground)"
export const DEFAULT_LOADING_GRID_STROKE = "color-mix(in oklch, var(--chart-grid, var(--border)) 50%, transparent)"
export const DEFAULT_LOADING_GRID_SHIMMER_STROKE = "color-mix(in oklch, var(--foreground) 68%, transparent)"
export const DEFAULT_LOADING_STROKE_OPACITY = 0.5

export interface LineChartLoadingProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  margin?: Partial<Margin>
  /** Stroke color for the animated loading segment. */
  stroke?: string
  /** Stroke opacity for the animated loading segment. Default: 0.5 */
  strokeOpacity?: number
  gridStroke?: string
  gridShimmerStroke?: string
  /** Animate a shimmer band across grid lines. Default: true */
  gridShimmer?: boolean
  gridShimmerLength?: number
  gridShimmerSpeed?: number
  gridShimmerSync?: boolean
  /** `"pulse"` (default) or `"sweep"`. */
  loadingStyle?: LoadingStyle
  /** Centered shimmer label text. Default: "Loading" */
  label?: string
  /** Aspect ratio as "width / height". Default: "2 / 1" */
  aspectRatio?: string
  className?: string
}

/** The loading skeleton for a `LineChart`: placeholder data, grid shimmer and the pulse or sweep line. */
export function LineChartLoading(h: AnyH, props: LineChartLoadingProps) {
  const {
    stroke = DEFAULT_LOADING_STROKE,
    strokeOpacity = DEFAULT_LOADING_STROKE_OPACITY,
    gridStroke = DEFAULT_LOADING_GRID_STROKE,
    gridShimmerStroke = DEFAULT_LOADING_GRID_SHIMMER_STROKE,
    gridShimmer = true,
    gridShimmerSync = false,
    loadingStyle = "pulse",
    label = "Loading",
    aspectRatio = "2 / 1",
    className = ""
  } = props
  return LineChart(h, {
    key: props.key,
    animationDuration: 0,
    aspectRatio,
    className,
    data: skeletonData(),
    loadingLabel: label,
    ...(props.margin ? { margin: props.margin } : {}),
    status: "loading",
    children: [
      Grid({
        horizontal: true,
        shimmer: loadingStyle === "sweep" ? false : gridShimmer,
        ...(props.gridShimmerLength != null ? { shimmerLength: props.gridShimmerLength } : {}),
        ...(props.gridShimmerSpeed != null ? { shimmerSpeed: props.gridShimmerSpeed } : {}),
        shimmerStroke: gridShimmerStroke,
        shimmerSync: gridShimmerSync,
        stroke: gridStroke
      }),
      Line({
        curve: curveNatural,
        dataKey: DEFAULT_SKELETON_DATA_KEY,
        fadeEdges: false,
        loadingStroke: stroke,
        loadingStrokeOpacity: strokeOpacity,
        loadingStyle,
        showHighlight: false,
        stroke: "transparent",
        strokeWidth: 2.5
      })
    ]
  })
}

let cached: Record<string, unknown>[] | undefined
/** One shared skeleton dataset, so every render sees the same array. */
export function skeletonData(): Record<string, unknown>[] {
  return (cached ??= generateChartSkeletonData({
    dataKey: DEFAULT_SKELETON_DATA_KEY,
    pointCount: DEFAULT_SKELETON_POINT_COUNT
  }))
}

export default LineChartLoading
