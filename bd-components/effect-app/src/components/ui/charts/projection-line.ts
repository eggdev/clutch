import type { CurveFactory } from "./visx-shapes"
import { curveLinear, linePathAttrs, linePathD } from "./visx-shapes"
import type { AnyH, ChartChild } from "./chart-context"
import { yScaleFor } from "./chart-context"
import { keyed } from "./chart-keys"
import { attrsOf } from "./chart-motion"
import { projectionLineConfigFromProps } from "./projection-config"
import { buildHorizontalTangentBezierPath, type ProjectionCurveKind, type ProjectionPoint } from "./projection-utils"

export type ProjectionStrokeStyle = "solid" | "gradient"

export interface ProjectionLineProps {
  /** Projection path points: anchor (last data row) + horizon end. */
  data: ProjectionPoint[]
  /** Y-scale group id. Default: `"left"`. */
  yAxisId?: string | number
  /** Solid stroke color. Default: var(--chart-3) */
  stroke?: string
  /** Solid or path-aligned gradient stroke. Default: solid */
  strokeStyle?: ProjectionStrokeStyle
  /** Gradient start color when `strokeStyle` is gradient. Default: `stroke` */
  gradientStart?: string
  /** Gradient end color when `strokeStyle` is gradient. Default: var(--chart-5) */
  gradientEnd?: string
  /** Stroke width. Default: 2 */
  strokeWidth?: number
  /** Straight segment or horizontal-tangent S-curve. Default: linear */
  curveKind?: ProjectionCurveKind
  /** Advanced curve override (used when `curveKind` is omitted). */
  curve?: CurveFactory
  /** Dash pattern. Default: "6,4" */
  strokeDasharray?: string
  /** Stroke opacity. Default: 1 */
  strokeOpacity?: number
  /** Show horizon endpoint marker. Default: true */
  showEndMarker?: boolean
  /** @deprecated Use `showEndMarker`. */
  showEndpoints?: boolean
  /** Endpoint marker radius. Default: 5 */
  endpointRadius?: number
  className?: string
}

function resolveVisibleEndX(endX: number, innerWidth: number, endpointRadius: number, strokeWidth: number): number {
  const edgePadding = endpointRadius + strokeWidth * 0.5 + 1
  return Math.min(endX, Math.max(0, innerWidth - edgePadding))
}

const isStrokePhase = (phase: string) => phase === "revealing" || phase === "ready" || phase === "exitingReady"

/**
 * A dashed (or gradient) projection from the last data row to a future
 * horizon. It extends the chart's x-domain max and the y-domain of its axis
 * (the shell reads the `projection` field). The horizon dot is a separate child,
 * `ProjectionLineEndMarker`, drawn outside the reveal clip.
 */
export function ProjectionLine(props: ProjectionLineProps): ChartChild {
  const {
    data,
    yAxisId,
    stroke = "var(--chart-3)",
    strokeStyle = "solid",
    gradientStart,
    gradientEnd = "var(--chart-5)",
    strokeWidth = 2,
    curveKind = "linear",
    curve,
    strokeDasharray = "6,4",
    strokeOpacity = 1,
    showEndMarker,
    showEndpoints,
    endpointRadius = 5,
    className
  } = props
  const config = projectionLineConfigFromProps({ data, yAxisId })
  return {
    kind: "ProjectionLine",
    layer: "pre",
    ...(config ? { projection: config } : {}),
    render: (h: AnyH, ctx, index) => {
      const { xScale, chartPhase, innerWidth } = ctx
      const yScale = yScaleFor(ctx, yAxisId)
      const showMarker = showEndMarker ?? showEndpoints ?? true
      const resolvedGradientStart = gradientStart ?? stroke
      const gradientId = `${ctx.id}-projection-${index}`.replace(/:/g, "")

      const getX = (point: ProjectionPoint) => (xScale as (d: Date) => number | undefined)(point.date) ?? 0
      const getY = (point: ProjectionPoint) => yScale(point.value) ?? 0
      const startPoint = data[0]
      const endPoint = data.at(-1)
      if (data.length < 2 || !startPoint || !endPoint) return []

      const startX = getX(startPoint)
      const startY = getY(startPoint)
      const endY = getY(endPoint)
      const visibleEndX = resolveVisibleEndX(getX(endPoint), innerWidth, showMarker ? endpointRadius : 0, strokeWidth)

      const showStroke = isStrokePhase(chartPhase)
      const resolvedStroke = strokeStyle === "gradient" ? `url(#${gradientId})` : stroke
      const strokeAttrs = {
        stroke: showStroke ? resolvedStroke : "transparent",
        "stroke-dasharray": strokeDasharray,
        "stroke-linecap": "round",
        "stroke-opacity": strokeOpacity,
        "stroke-width": strokeWidth
      }

      let path
      if (curveKind === "bezier") {
        path = h.path.attrs(
          attrsOf({ d: buildHorizontalTangentBezierPath(startX, startY, visibleEndX, endY), fill: "none", ...strokeAttrs })
        )
      } else if (curveKind === "linear") {
        path = h.path.attrs(
          attrsOf({ d: `M ${startX},${startY} L ${visibleEndX},${endY}`, fill: "none", ...strokeAttrs })
        )
      } else {
        path = h.path.attrs(
          attrsOf({
            ...linePathAttrs(
              linePathD({ data, curve: (curve ?? curveLinear) as never, x: getX, y: getY })
            ),
            ...strokeAttrs
          })
        )
      }

      return keyed(
        `projection-${index}`,
        h.g.attr("class", className ?? "chart-projection-line").children(
          strokeStyle === "gradient"
            ? h.defs.children(
                h.linearGradient
                  .attrs({
                    gradientUnits: "userSpaceOnUse",
                    id: gradientId,
                    x1: String(startX),
                    x2: String(visibleEndX),
                    y1: String(startY),
                    y2: String(endY)
                  })
                  .children(
                    h.stop.attrs({ offset: "0%", "stop-color": resolvedGradientStart }),
                    h.stop.attrs({ offset: "100%", "stop-color": gradientEnd })
                  )
              )
            : null,
          path
        )
      )
    }
  }
}

export default ProjectionLine
