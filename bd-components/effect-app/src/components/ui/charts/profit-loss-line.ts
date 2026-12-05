import { yScaleFor, type ChartChild } from "./chart-context"
import { keyed } from "./chart-keys"
import { attrsOf } from "./chart-motion"
import { type FadeEdges, fadeGradientStops, resolveFadeSides } from "./fade-edges"
import { useProfitLossLegendHover } from "./profit-loss-legend-hover"
import { splitProfitLossSegments } from "./profit-loss-segments"
import { type CurveFactory, curveLinear, linePathAttrs, linePathD } from "./visx-shapes"

/** Semantic trend tokens with Tailwind fallbacks for apps without `--chart-positive` / `--chart-negative`. */
export const PROFIT_LOSS_POSITIVE_COLOR = "var(--chart-positive, var(--chart-positive, var(--chart-2)))"
export const PROFIT_LOSS_NEGATIVE_COLOR = "var(--chart-negative, var(--chart-negative, var(--destructive)))"

const LEGEND_DIM_OPACITY = 0.25

export function profitLossColor(value: number) {
  return value >= 0 ? PROFIT_LOSS_POSITIVE_COLOR : PROFIT_LOSS_NEGATIVE_COLOR
}

export const PROFIT_LOSS_TOOLTIP_LABEL_FALLBACK = "Profit/Loss"

export function resolveProfitLossTooltipLabel(label: string) {
  const trimmed = label.trim()
  return trimmed || PROFIT_LOSS_TOOLTIP_LABEL_FALLBACK
}

export interface ProfitLossLineProps {
  dataKey: string
  xDataKey?: string
  strokeWidth?: number
  positiveColor?: string
  negativeColor?: string
  /** Curve function. Default: curveLinear */
  curve?: CurveFactory
  /** Fade the line stroke toward transparent at the chart edges. Default: false */
  fadeEdges?: FadeEdges
  /**
   * Overrides the hovered profit / loss legend item (0 profit, 1 loss). Left
   * out, a line built inside a `ProfitLossLegendHoverProvider`'s `view` reads
   * the provider's hover, as the original reads its context.
   */
  hoveredIndex?: number | null
}

const segmentLegendIndex = (isPositive: boolean) => (isPositive ? 0 : 1)

/**
 * A profit / loss line: the series split at zero crossings, green above and
 * red below, dimming the other sign while its legend item or its tooltip
 * point is hovered. It is not a `Line`: add one (e.g. transparent) for the
 * y-domain and the tooltip rows.
 */
export function ProfitLossLine(props: ProfitLossLineProps): ChartChild {
  const {
    dataKey,
    xDataKey = "date",
    strokeWidth = 2.5,
    positiveColor = PROFIT_LOSS_POSITIVE_COLOR,
    negativeColor = PROFIT_LOSS_NEGATIVE_COLOR,
    curve = curveLinear,
    fadeEdges = false
  } = props
  // Read when the factory runs, inside the provider's `view` (the context read).
  const hoveredIndex = props.hoveredIndex === undefined ? useProfitLossLegendHover().hoveredIndex : props.hoveredIndex
  return {
    kind: "ProfitLossLine",
    layer: "pre",
    render: (h, ctx) => {
      const { tooltipData, renderData, xScale, xAccessor, innerWidth } = ctx
      const yScale = yScaleFor(ctx)
      const fadeSides = resolveFadeSides(fadeEdges)
      const fadeStops = fadeSides.any ? fadeGradientStops(fadeSides) : null
      const positiveGradientId = `profit-loss-gradient-pos-${dataKey}-${ctx.id}`
      const negativeGradientId = `profit-loss-gradient-neg-${dataKey}-${ctx.id}`

      let focusedLegendIndex: number | null = null
      if (hoveredIndex !== null) focusedLegendIndex = hoveredIndex
      else if (tooltipData) {
        const value = tooltipData.point[dataKey]
        if (typeof value === "number") focusedLegendIndex = segmentLegendIndex(value >= 0)
      }

      const segments = splitProfitLossSegments({ data: renderData, dataKey, xDataKey, xAccessor })
      const getX = (d: Record<string, unknown>) => xScale(xAccessor(d)) ?? 0
      const getY = (d: Record<string, unknown>) => {
        const value = d[dataKey]
        return typeof value === "number" ? (yScale(value) ?? 0) : 0
      }
      const gradient = (id: string, color: string) =>
        h.linearGradient
          .attrs({ gradientUnits: "userSpaceOnUse", id, x1: "0", x2: String(innerWidth), y1: "0", y2: "0" })
          .children(
            (fadeStops ?? []).map((stop) =>
              h.stop.attr("offset", String(stop.offset)).style({ stopColor: color, stopOpacity: String(stop.opacity) }).key(String(stop.offset))
            )
          )

      const slot = (name: string, value: unknown) => keyed(`profit-loss-${dataKey}-${name}`, value)
      return [
        ...slot("defs", fadeStops ? h.defs.children(gradient(positiveGradientId, positiveColor), gradient(negativeGradientId, negativeColor)) : null),
        ...segments.map((segment) => {
          const isDimmed = focusedLegendIndex !== null && focusedLegendIndex !== segmentLegendIndex(segment.isPositive)
          const firstPoint = segment.data[0]
          const lastPoint = segment.data.at(-1)
          const segmentKey = `${dataKey}-${segment.isPositive ? "pos" : "neg"}-${String(firstPoint?.[xDataKey])}-${String(lastPoint?.[xDataKey])}`
          const stroke = segment.isPositive ? positiveColor : negativeColor
          const segmentStroke = fadeStops ? `url(#${segment.isPositive ? positiveGradientId : negativeGradientId})` : stroke
          const d = linePathD({ data: segment.data, curve, x: getX, y: getY })
          return h.g
            .attrs({ opacity: String(isDimmed ? LEGEND_DIM_OPACITY : 1) })
            .style({ transition: "opacity 0.2s ease-in-out" })
            .key(segmentKey)
            .children(
              h.path.attrs(
                attrsOf({
                  ...linePathAttrs(d),
                  stroke: segmentStroke,
                  "stroke-linejoin": "round",
                  "stroke-width": strokeWidth
                })
              )
            )
        })
      ]
    }
  }
}

export default ProfitLossLine
