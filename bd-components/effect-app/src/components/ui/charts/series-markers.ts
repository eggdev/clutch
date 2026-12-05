import { clipRevealTransition } from "./animation"
import { type AnyH, type ChartCtx, defaultScatterColors, yScaleFor } from "./chart-context"
import {
  getSeriesMarkerVisualExtent,
  SeriesPointMarker,
  type SeriesPointMarkerStyle,
  StaticSeriesPointMarker
} from "./series-point-marker"

export interface SeriesMarkersOptions extends SeriesPointMarkerStyle {
  dataKey: string
  /** Marker fill color. Defaults to series stroke or chart palette color. */
  fill?: string | undefined
  /** Whether to animate markers with clip reveal. Default: true */
  animate?: boolean | undefined
  /**
   * Optional per-point pixel offset (e.g. scatter jitter). Must be
   * deterministic for a given `(index, seriesIndex)` pair.
   */
  getPointOffset?: ((index: number, seriesIndex: number) => { x: number; y: number }) | undefined
}

interface PointAt {
  index: number
  cx: number
  cy: number
  revealDelay: number
}

interface MarkerStyle {
  fill: string
  stroke: string
  strokeWidth: number
  ringGap: number
  outlineWidth: number
  outlineColor?: string | undefined
  radius: number
}

/** `SeriesMarkers`: scatter-style circle markers at each data point of a series. */
export function SeriesMarkers(h: AnyH, ctx: ChartCtx, options: SeriesMarkersOptions) {
  const {
    dataKey,
    fill,
    stroke,
    strokeWidth = 2,
    ringGap = 2,
    outlineWidth = 0,
    outlineColor,
    radius = 5,
    animate = true,
    fadeOnHover = true,
    inactiveOpacity = 0.5,
    inactiveBlur = 2,
    enterBlur = 2,
    showActiveHighlight = true,
    getPointOffset
  } = options
  const { data, xScale, innerWidth, enterTransition, animationDuration, revealEpoch, isLoaded, xAccessor, lines } = ctx

  const found = lines.findIndex((line) => line.dataKey === dataKey)
  const seriesIndex = found >= 0 ? found : 0
  const seriesConfig = lines[seriesIndex]
  const yScale = yScaleFor(ctx, seriesConfig?.yAxisId)
  const seriesColor = defaultScatterColors[seriesIndex % defaultScatterColors.length] ?? defaultScatterColors[0]

  const resolvedFill = fill ?? seriesConfig?.stroke ?? seriesColor
  const resolvedStroke = stroke ?? resolvedFill

  const visualExtent = getSeriesMarkerVisualExtent({ radius, strokeWidth, ringGap, outlineWidth, showActiveHighlight })
  const revealDurationSec = clipRevealTransition(enterTransition).duration ?? animationDuration / 1000
  const enterDuration = 0.5
  const isRevealing = animate && !isLoaded

  const getY = (d: Record<string, unknown>) => {
    const value = d[dataKey]
    return typeof value === "number" ? (yScale(value) ?? 0) : null
  }

  const points: PointAt[] = data.flatMap((d, index) => {
    const cy = getY(d)
    if (cy === null) return []
    const offset = getPointOffset?.(index, seriesIndex)
    const cx = (xScale(xAccessor(d)) ?? 0) + (offset?.x ?? 0)
    const leadingEdge = Math.max(0, cx - visualExtent)
    const revealDelay = innerWidth > 0 && isRevealing ? (leadingEdge / innerWidth) * revealDurationSec : 0
    return [{ index, cx, cy: cy + (offset?.y ?? 0), revealDelay }]
  })

  const markerStyle: MarkerStyle = {
    fill: resolvedFill,
    stroke: resolvedStroke,
    strokeWidth,
    ringGap,
    outlineWidth,
    outlineColor,
    radius
  }

  if (isRevealing) {
    return h.g.key(`${dataKey}-markers-reveal`).children(
      points.map((point) =>
        SeriesPointMarker(h, {
          cx: point.cx,
          cy: point.cy,
          dataKey,
          enterBlur,
          enterDuration,
          index: point.index,
          revealDelay: point.revealDelay,
          revealEpoch: revealEpoch ?? 0,
          ...markerStyle
        }).key(`${dataKey}-${point.index}`)
      )
    )
  }

  // Plain dots render as bare circles, same output as `StaticSeriesPointMarker`.
  const plainDots = strokeWidth <= 0 && outlineWidth <= 0
  const baseMarkers = points.map((point) =>
    (plainDots
      ? h.circle.attrs({ cx: String(point.cx), cy: String(point.cy), fill: resolvedFill, r: String(radius) })
      : StaticSeriesPointMarker(h, { cx: point.cx, cy: point.cy, ...markerStyle })
    ).key(`${dataKey}-${point.index}-static`)
  )
  const activeScale = showActiveHighlight ? 1.35 : 1

  // Hover dim wrapper: opacity + blur on the whole point grid.
  const { tooltipData, legendHoveredIndex } = ctx
  const isLegendDimmed = legendHoveredIndex !== null && legendHoveredIndex !== seriesIndex
  const dimBase = fadeOnHover && (tooltipData !== null || isLegendDimmed)
  const filter = dimBase && inactiveBlur > 0 ? `blur(${inactiveBlur}px)` : "none"
  const dim = h.g
    .key(`${dataKey}-dim`)
    .attrs({
      opacity: String(dimBase ? inactiveOpacity : 1),
      style: `transition: opacity 0.15s ease-in-out, filter 0.15s ease-in-out; filter: ${filter};`
    })
    .children(baseMarkers)

  // Active highlight: the scaled marker of the hovered point, on top.
  let active: unknown = null
  if (
    fadeOnHover &&
    tooltipData !== null &&
    !(tooltipData.activeDataKey !== undefined && tooltipData.activeDataKey !== dataKey)
  ) {
    const activePoint = points.find((point) => point.index === tooltipData.index)
    if (activePoint) {
      active = StaticSeriesPointMarker(h, { cx: activePoint.cx, cy: activePoint.cy, scale: activeScale, ...markerStyle }).key(
        `${dataKey}-active`
      )
    }
  }

  return h.g.key(`${dataKey}-markers`).children(dim, active as never)
}
