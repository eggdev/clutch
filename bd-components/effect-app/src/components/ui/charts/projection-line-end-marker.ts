import { type ChartChild, yScaleFor } from "./chart-context"
import { keyed } from "./chart-keys"
import type { ProjectionPoint } from "./projection-utils"

export interface ProjectionLineEndMarkerProps {
  data: ProjectionPoint[]
  yAxisId?: string | number
  stroke?: string
  strokeOpacity?: number
  radius?: number
}

/** The projection horizon dot, drawn after the series reveal clip (the "post" layer). */
export function ProjectionLineEndMarker(props: ProjectionLineEndMarkerProps): ChartChild {
  const { data, yAxisId, stroke = "var(--chart-3)", strokeOpacity = 1, radius = 5 } = props
  return {
    kind: "ProjectionLineEndMarker",
    layer: "post",
    render: (h, ctx, index) => {
      const { xScale, chartPhase, innerWidth } = ctx
      const yScale = yScaleFor(ctx, yAxisId)
      const showStroke = chartPhase === "revealing" || chartPhase === "ready" || chartPhase === "exitingReady"
      if (!showStroke || data.length < 2) return []
      const endPoint = data.at(-1)
      if (!endPoint) return []
      const edgePadding = radius + 1
      const endX = Math.min((xScale as (d: Date) => number | undefined)(endPoint.date) ?? 0, Math.max(0, innerWidth - edgePadding))
      const endY = yScale(endPoint.value) ?? 0
      return keyed(
        `projection-end-marker-${index}`,
        h.circle.attrs({
          cx: String(endX),
          cy: String(endY),
          fill: stroke,
          "fill-opacity": String(strokeOpacity),
          r: String(radius * 0.85)
        })
      )
    }
  }
}

export default ProjectionLineEndMarker
