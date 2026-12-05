import { Area } from "./area"
import { AreaChart } from "./area-chart"
import type { AnyH } from "./chart-context"
import { DEFAULT_SKELETON_DATA_KEY } from "./generate-chart-skeleton-data"
import { Grid } from "./grid"
import {
  DEFAULT_LOADING_GRID_SHIMMER_STROKE,
  DEFAULT_LOADING_GRID_STROKE,
  DEFAULT_LOADING_STROKE,
  DEFAULT_LOADING_STROKE_OPACITY,
  type LineChartLoadingProps,
  skeletonData
} from "./line-chart-loading"
import { curveNatural } from "./visx-shapes"

export type AreaChartLoadingProps = LineChartLoadingProps

/** The loading skeleton for an `AreaChart`. */
export function AreaChartLoading(h: AnyH, props: AreaChartLoadingProps) {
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
  return AreaChart(h, {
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
      Area({
        curve: curveNatural,
        dataKey: DEFAULT_SKELETON_DATA_KEY,
        fadeEdges: false,
        fill: "transparent",
        fillOpacity: 0,
        loading: true,
        loadingStroke: stroke,
        loadingStrokeOpacity: strokeOpacity,
        loadingStyle,
        showHighlight: false,
        showLine: true,
        stroke: "transparent",
        strokeWidth: 2
      })
    ]
  })
}

export default AreaChartLoading
