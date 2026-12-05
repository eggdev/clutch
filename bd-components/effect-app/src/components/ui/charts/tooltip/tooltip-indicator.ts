import { chartCssVars, type AnyH } from "../chart-context"
import type { SpringConfig } from "../chart-config-context"
import { DEFAULT_CHART_CONFIG } from "../chart-config-context"
import { springTo } from "../chart-motion"
import { type IndicatorFadeEdges, indicatorFadeGradientStops, resolveVerticalFadeSides } from "../indicator-fade"

export type IndicatorWidth =
  | number // Pixel width
  | "line" // 1px line (default)
  | "thin" // 2px
  | "medium" // 4px
  | "thick" // 8px

export interface TooltipIndicatorOptions {
  /** Live X position in pixels (center of the indicator). */
  x: number
  /** X at the start of this hover; the element renders it and springs from it to `x`. */
  anchorX: number
  height: number
  width?: IndicatorWidth
  span?: number | undefined
  columnWidth?: number | undefined
  colorEdge?: string
  colorMid?: string
  colorEnd?: string | undefined
  /** Live Y (px) where the indicator ends, e.g. the hovered point. Default: `height`. */
  bottom?: number | undefined
  anchorBottom?: number | undefined
  fadeEdges?: IndicatorFadeEdges | boolean
  fadeLength?: number | undefined
  animate?: boolean
  gradientId: string
  springConfig?: SpringConfig | undefined
  strokeDasharray?: string | undefined
}

function resolveWidth(width: IndicatorWidth): number {
  if (typeof width === "number") return width
  switch (width) {
    case "line":
      return 1
    case "thin":
      return 2
    case "medium":
      return 4
    case "thick":
      return 8
    default:
      return 1
  }
}

/** Colour at a gradient `offset` ("40%") on a top -> bottom ramp. */
function verticalRampColor(top: string, end: string, offset: string): string {
  const percent = Number.parseFloat(offset)
  if (percent <= 0) return top
  if (percent >= 100) return end
  return `color-mix(in srgb, ${end} ${percent}%, ${top})`
}

/**
 * The crosshair. The React indicator mounts per hover and springs `x` / the
 * end `y` toward the cursor; here the element renders the hover's first
 * position (`anchorX`) and a spring mount follows `x`.
 */
export function TooltipIndicator(h: AnyH, options: TooltipIndicatorOptions) {
  const {
    x,
    anchorX,
    height,
    width = "line",
    span,
    columnWidth,
    colorEdge = chartCssVars.crosshair,
    colorMid = chartCssVars.crosshair,
    colorEnd,
    bottom,
    anchorBottom,
    fadeEdges = "both",
    fadeLength = 10,
    animate = true,
    gradientId,
    springConfig,
    strokeDasharray
  } = options
  const effectiveSpring = springConfig ?? DEFAULT_CHART_CONFIG.tooltipSpring
  const pixelWidth = span !== undefined && columnWidth !== undefined ? span * columnWidth : resolveWidth(width)
  const clampEnd = (value: number | undefined) => Math.max(0, Math.min(height, value ?? height))
  const rectX = x - pixelWidth / 2
  const lineX = x
  const endY = clampEnd(bottom)
  const anchorRectX = anchorX - pixelWidth / 2
  const anchorEndY = clampEnd(anchorBottom)
  const indicatorFill = colorMid || colorEdge
  const fadeSides = resolveVerticalFadeSides(fadeEdges)
  const spring = { stiffness: effectiveSpring.stiffness, damping: effectiveSpring.damping }

  if (strokeDasharray) {
    const strokeWidth = Math.max(1, pixelWidth)
    return animate
      ? h.line
          .attrs({
            stroke: indicatorFill,
            "stroke-dasharray": strokeDasharray,
            "stroke-width": String(strokeWidth),
            x1: String(anchorX),
            x2: String(anchorX),
            y1: "0",
            y2: String(anchorEndY)
          })
          .onMount(
            springTo({
              tracks: [
                { kind: "attr", name: "x1", target: lineX, ...spring },
                { kind: "attr", name: "x2", target: lineX, ...spring },
                { kind: "attr", name: "y2", target: endY, ...spring }
              ]
            })
          )
      : h.line.attrs({
          stroke: indicatorFill,
          "stroke-dasharray": strokeDasharray,
          "stroke-width": String(strokeWidth),
          x1: String(lineX),
          x2: String(lineX),
          y1: "0",
          y2: String(endY)
        })
  }

  const rect = (fill: string) =>
    animate
      ? h.rect
          .attrs({ fill, height: String(anchorEndY), width: String(pixelWidth), x: String(anchorRectX), y: "0" })
          .onMount(
            springTo({
              tracks: [
                { kind: "attr", name: "x", target: rectX, ...spring },
                { kind: "attr", name: "height", target: endY, ...spring }
              ]
            })
          )
      : h.rect.attrs({ fill, height: String(endY), width: String(pixelWidth), x: String(rectX), y: "0" })

  if (!(fadeSides.any || colorEnd)) return rect(indicatorFill)

  const fadeStops = indicatorFadeGradientStops(fadeSides, fadeLength)
  if (colorEnd && fadeStops.length === 1) fadeStops.push({ offset: "100%", opacity: 1 })

  return h.g.children(
    h.defs.children(
      h.linearGradient.attrs({ id: gradientId, x1: "0%", x2: "0%", y1: "0%", y2: "100%" }).children(
        fadeStops.map((stop) =>
          h.stop
            .attr("offset", stop.offset)
            .style({
              stopColor: colorEnd ? verticalRampColor(indicatorFill, colorEnd, stop.offset) : indicatorFill,
              stopOpacity: String(stop.opacity)
            })
            .key(stop.offset)
        )
      )
    ),
    rect(`url(#${gradientId})`)
  )
}
