import type { AnyH, Margin } from "../chart-context"
import { generateHeatmapSkeletonFromTarget } from "./generate-heatmap-skeleton-data"
import { HeatmapCells } from "./heatmap-cells"
import { HeatmapChart } from "./heatmap-chart"
import type { HeatmapColumn } from "./heatmap-context"
import { HeatmapXAxis } from "./heatmap-x-axis"
import { HeatmapYAxis } from "./heatmap-y-axis"

export interface HeatmapChartLoadingProps {
  /** Unique across the page: the chart is a stateful component. */
  key: string
  /** Target column data used to size the skeleton grid. */
  data: HeatmapColumn[]
  /** Visible time range: filters week columns that overlap the domain. */
  xDomain?: [Date, Date] | undefined
  /** Chart margins */
  margin?: Partial<Margin> | undefined
  /** Gap between cells in pixels. Default: 2 */
  gap?: number | undefined
  /** Corner radius for each cell. Default: 2 */
  cornerRadius?: number | undefined
  /** Centered shimmer label text. Default: "Loading" */
  label?: string | undefined
  /** Additional class name for the container */
  className?: string | undefined
}

export function HeatmapChartLoading(h: AnyH, props: HeatmapChartLoadingProps) {
  const { data, xDomain, margin, gap = 2, cornerRadius = 2, label = "Loading", className = "" } = props
  const skeletonData = generateHeatmapSkeletonFromTarget(data)

  return HeatmapChart(h, {
    key: props.key,
    className,
    data: skeletonData,
    gap,
    loadingLabel: label,
    margin,
    status: "loading",
    xDomain,
    children: [HeatmapCells({ cornerRadius, interactive: false }), HeatmapXAxis(), HeatmapYAxis()]
  })
}

export default HeatmapChartLoading
