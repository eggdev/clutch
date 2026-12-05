import { cn } from "@/lib/utils"
import type { HeatmapChild } from "./heatmap-context"
import { getHeatmapColumnMonthAnchor } from "./heatmap-utils"

export interface HeatmapXAxisProps {
  /** Additional class name for labels */
  className?: string | undefined
}

const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short" })

/** Month labels above the grid, laid over the chart container. */
export function HeatmapXAxis(props: HeatmapXAxisProps = {}): HeatmapChild {
  const { className } = props
  return {
    kind: "HeatmapXAxis",
    overlay: (h, ctx) => {
      const { data, margin, xScale } = ctx
      const ticks: { label: string; x: number; key: string }[] = []
      let lastMonthKey = ""

      for (let columnIndex = 0; columnIndex < data.length; columnIndex++) {
        const column = data[columnIndex]
        if (!column) {
          continue
        }

        const monthAnchor = getHeatmapColumnMonthAnchor(column)
        if (!monthAnchor) {
          continue
        }

        const monthKey = `${monthAnchor.getFullYear()}-${monthAnchor.getMonth()}`
        if (monthKey === lastMonthKey) {
          continue
        }

        ticks.push({
          label: monthFmt.format(monthAnchor),
          x: margin.left + xScale(columnIndex),
          key: monthKey
        })
        lastMonthKey = monthKey
      }

      return ticks.map((tick) =>
        h.div
          .attr("class", "pointer-events-none absolute")
          .style({ top: "0px", left: `${tick.x}px`, width: "0px", display: "flex", justifyContent: "flex-start" })
          .key(`${ctx.id}:x-axis:${tick.key}`)
          .children(
            h.span.attr("class", cn("whitespace-nowrap text-muted-foreground text-xs", className)).children(tick.label)
          )
      )
    }
  }
}

export default HeatmapXAxis
