import { cn } from "@/lib/utils"
import type { HeatmapChild } from "./heatmap-context"
import {
  formatHeatmapYAxisLabel,
  getHeatmapDayLabels,
  type HeatmapYAxisLabelFormat,
  type HeatmapYAxisTickFilter,
  resolveHeatmapRowOpacity,
  shouldShowHeatmapYAxisTick
} from "./heatmap-utils"

export interface HeatmapYAxisProps {
  /** Additional class name for labels */
  className?: string | undefined
  /** Which row ticks to display. Default: `"odd"` (Mon / Wed / Fri). */
  tickFilter?: HeatmapYAxisTickFilter | undefined
  /** Label format: `"initial"` shows the first letter only (Mon -> M). Default: `"full"`. */
  labelFormat?: HeatmapYAxisLabelFormat | undefined
  /** Per-row label opacity: mirrors `HeatmapCells` `rowOpacity`. */
  rowOpacity?: number | readonly number[] | undefined
}

/** Weekday labels beside the grid, laid over the chart container. */
export function HeatmapYAxis(props: HeatmapYAxisProps = {}): HeatmapChild {
  const { className, tickFilter = "odd", labelFormat = "full", rowOpacity } = props
  return {
    kind: "HeatmapYAxis",
    overlay: (h, ctx) => {
      const { margin, binHeight, gap, yScale, weekStartDay } = ctx
      const labels = getHeatmapDayLabels(weekStartDay)
        .map((label, row) => ({
          row,
          label: formatHeatmapYAxisLabel(label, labelFormat),
          y: margin.top + yScale(row) + (binHeight - gap) / 2
        }))
        .filter((tick) => shouldShowHeatmapYAxisTick(tick.row, tickFilter))

      return labels.map((tick) =>
        h.div
          .attr("class", "pointer-events-none absolute")
          .style({
            top: `${tick.y}px`,
            left: "4px",
            width: `${Math.max(margin.left - 12, 0)}px`,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            transform: "translateY(-50%)"
          })
          .key(`${ctx.id}:y-axis:${tick.row}`)
          .children(
            h.span
              .attr("class", cn("whitespace-nowrap text-muted-foreground text-xs", className))
              .style({ opacity: String(resolveHeatmapRowOpacity(tick.row, rowOpacity)) })
              .children(tick.label)
          )
      )
    }
  }
}

export default HeatmapYAxis
