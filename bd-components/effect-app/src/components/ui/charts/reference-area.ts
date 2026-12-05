import { motionEl, type Transition } from "@/lib/motion"
import { chartCssVars, type ChartChild, yScaleFor } from "./chart-context"
import { keyed } from "./chart-keys"
import { attrsOf } from "./chart-motion"
import { type PatternPresetId, renderPatternPreset } from "./pattern-preset"
import { referenceAreaConfigFromProps } from "./reference-area-config"
import { computeReferenceAreaRect, type ReferenceAreaIfOverflow } from "./reference-area-geometry"
import { isReferenceAreaVisiblePhase } from "./y-domain-utils"

const DEFAULT_FILL =
  "color-mix(in oklch, var(--chart-foreground-muted, color-mix(in oklch, var(--muted-foreground) 45%, transparent)) 12%, transparent)"

export type ReferenceAreaStrokeStyle = "solid" | "dashed"

export interface ReferenceAreaProps {
  /** Lower Y data bound (extends to plot top when omitted). */
  y1?: number
  /** Upper Y data bound (extends to plot bottom when omitted). */
  y2?: number
  /** Starting X data coordinate (extends to plot left when omitted). */
  x1?: Date | number
  /** Ending X data coordinate (extends to plot right when omitted). */
  x2?: Date | number
  /** Y-scale group id. Default: `"left"`. */
  yAxisId?: string | number
  /** Solid fill when `pattern` is `"none"`. */
  fill?: string
  fillOpacity?: number
  /** Pattern preset. `"none"` uses solid `fill`. */
  pattern?: PatternPresetId
  /** Pattern stroke / tile color. */
  patternColor?: string
  patternScale?: number
  patternStrokeWidth?: number
  patternRadius?: number
  patternComplement?: boolean
  patternFill?: string
  patternDotFill?: boolean
  patternTileBackground?: string
  stroke?: string
  strokeWidth?: number
  strokeStyle?: ReferenceAreaStrokeStyle
  /** Dash array when `strokeStyle` is `"dashed"`. Default: `"4,4"`. */
  strokeDasharray?: string
  /** Fade fill and edge lines at left/right. Default: true */
  fadeEdges?: boolean
  /** Horizontal fade zone as % of plot width per edge. Default: 10 */
  fadeEdgesLength?: number
  /** Y-axis tick label color for values inside this band. */
  axisLabelColor?: string
  /** Inward bracket markers at the horizontal center of the band. */
  showMarkers?: boolean
  markerColor?: string
  markerSize?: number
  ifOverflow?: ReferenceAreaIfOverflow
  className?: string
}

const ENTER_FADE_MS = 420

const clampFadeLength = (length: number): number => Math.min(45, Math.max(0, length))

function bracketMarkerPath(centerX: number, edgeY: number, size: number, direction: "down" | "up"): string {
  const half = size / 2
  if (direction === "down") {
    return `M ${centerX - half} ${edgeY} L ${centerX + half} ${edgeY} L ${centerX} ${edgeY + size} Z`
  }
  return `M ${centerX - half} ${edgeY} L ${centerX + half} ${edgeY} L ${centerX} ${edgeY - size} Z`
}

/**
 * A horizontal (or rectangular) reference band behind the series. It sits in
 * the underlay (outside the reveal clip), fades in with the chart and tells the
 * y-axis which tick labels fall inside it (`axisLabelColor`).
 */
export function ReferenceArea(props: ReferenceAreaProps): ChartChild {
  const {
    y1,
    y2,
    x1,
    x2,
    yAxisId,
    fill = DEFAULT_FILL,
    fillOpacity = 1,
    pattern = "none",
    patternColor = chartCssVars.foregroundMuted,
    patternScale = 1,
    patternStrokeWidth,
    patternRadius,
    patternComplement,
    patternFill,
    patternDotFill,
    patternTileBackground,
    stroke = chartCssVars.foregroundMuted,
    strokeWidth = 1,
    strokeStyle = "dashed",
    strokeDasharray = "4,4",
    fadeEdges = true,
    fadeEdgesLength = 10,
    axisLabelColor,
    showMarkers = false,
    markerColor = "var(--chart-1)",
    markerSize = 6,
    ifOverflow = "hidden",
    className
  } = props
  return {
    kind: "ReferenceArea",
    layer: "underlay",
    referenceArea: referenceAreaConfigFromProps({ yAxisId, y1, y2, axisLabelColor }),
    render: (h, ctx, index) => {
      const { innerWidth, innerHeight, xScale, chartPhase, enterTransition } = ctx
      const yScale = yScaleFor(ctx, yAxisId)
      const uniqueId = `${ctx.id}-${index}`.replace(/:/g, "")
      const patternId = `chart-reference-area-pattern-${uniqueId}`
      const hMaskId = `chart-reference-area-fade-${uniqueId}`
      const hGradientId = `${hMaskId}-gradient`

      const rect = computeReferenceAreaRect({
        innerWidth,
        innerHeight,
        x1,
        x2,
        y1,
        y2,
        ifOverflow,
        xScale: xScale as never,
        yScale: yScale as never
      })
      const slot = (name: string, value: unknown) => keyed(`reference-area-${index}-${name}`, value)
      if (!rect) return []

      const usesPattern = pattern !== "none"
      const patternNode = usesPattern
        ? renderPatternPreset(h, pattern, patternId, {
            color: patternColor,
            scale: patternScale,
            strokeWidth: patternStrokeWidth,
            radius: patternRadius,
            complement: patternComplement,
            fill: patternFill,
            dotFill: patternDotFill,
            tileBackground: patternTileBackground
          })
        : null
      const fadeEdge = clampFadeLength(fadeEdgesLength)
      const edgeMask = fadeEdges ? `url(#${hMaskId})` : undefined
      const lineDash = strokeStyle === "dashed" ? strokeDasharray : undefined

      const { x, y, width, height } = rect
      const topEdgeY = y
      const bottomEdgeY = y + height
      const centerX = x + width / 2
      const visible = isReferenceAreaVisiblePhase(chartPhase)
      const fadeTransition: Transition =
        enterTransition && typeof enterTransition === "object"
          ? enterTransition
          : { duration: ENTER_FADE_MS / 1000, ease: "easeOut" }
      const areaFill = usesPattern && patternNode ? `url(#${patternId})` : fill

      const stop = (offset: string, opacity: string) =>
        h.stop.attr("offset", offset).style({ stopColor: "white", stopOpacity: opacity })

      return slot(
        "group",
        motionEl(h.g.attrs({ "aria-hidden": "true", class: className ?? "chart-reference-area", opacity: "0" }), {
          initial: { opacity: 0 },
          animate: { opacity: visible ? 1 : 0 },
          transition: fadeTransition
        }).children(
          edgeMask
            ? h.defs.children(
                h.linearGradient
                  .attrs({ id: hGradientId, x1: "0%", x2: "100%", y1: "0%", y2: "0%" })
                  .children(
                    stop("0%", "0"),
                    stop(`${fadeEdge}%`, "1"),
                    stop(`${100 - fadeEdge}%`, "1"),
                    stop("100%", "0")
                  ),
                h.mask
                  .attr("id", hMaskId)
                  .children(
                    h.rect.attrs({
                      fill: `url(#${hGradientId})`,
                      height: String(innerHeight),
                      width: String(innerWidth),
                      x: "0",
                      y: "0"
                    })
                  )
              )
            : null,
          patternNode ?? null,
          h.rect.attrs(
            attrsOf({
              fill: areaFill,
              "fill-opacity": fillOpacity,
              height,
              mask: edgeMask,
              width,
              x,
              y
            })
          ),
          h.g.attrs(attrsOf({ mask: edgeMask })).children(
            h.line.attrs(
              attrsOf({
                stroke,
                "stroke-dasharray": lineDash,
                "stroke-width": strokeWidth,
                x1: x,
                x2: x + width,
                y1: topEdgeY,
                y2: topEdgeY
              })
            ),
            h.line.attrs(
              attrsOf({
                stroke,
                "stroke-dasharray": lineDash,
                "stroke-width": strokeWidth,
                x1: x,
                x2: x + width,
                y1: bottomEdgeY,
                y2: bottomEdgeY
              })
            )
          ),
          showMarkers
            ? [
                h.path.attrs({ d: bracketMarkerPath(centerX, topEdgeY, markerSize, "down"), fill: markerColor }),
                h.path.attrs({ d: bracketMarkerPath(centerX, bottomEdgeY, markerSize, "up"), fill: markerColor })
              ]
            : null
        )
      )
    }
  }
}

export default ReferenceArea
