import { chartCssVars, type ChartChild, yScaleFor } from "./chart-context"
import { AreaGradientDefs } from "./area-gradient-defs"
import { keyed } from "./chart-keys"
import { attrsOf } from "./chart-motion"
import type { LoadingStyle } from "./chart-phase"
import { type FadeEdges, resolveFadeSides } from "./fade-edges"
import { type LineLoadingPulseMode, LineLoadingPulseStroke, resolveLineLoadingPulseMode } from "./line-loading-pulse"
import { LineLoadingSweep } from "./loading-sweep"
import { resolveDashTailBounds } from "./path-stroke-utils"
import { SeriesDashTailOverlay } from "./series-dash-tail-overlay"
import { SeriesHighlightLayer } from "./series-highlight-layer"
import { SeriesHoverDim } from "./series-hover-dim"
import { SeriesMarkers } from "./series-markers"
import type { SeriesPointMarkerStyle } from "./series-point-marker"
import { areaClosedAttrs, areaClosedD, type CurveFactory, curveMonotoneX, linePathAttrs, linePathD } from "./visx-shapes"

export interface AreaProps {
  /** Key in data to use for y values */
  dataKey: string
  /** Y-scale group id (Recharts `yAxisId`). Default: `"left"`. */
  yAxisId?: string | number
  /** Fill color for the area gradient start. Default: var(--chart-line-primary, var(--chart-1)) */
  fill?: string
  /** Fill opacity at the top of the area. Default: 0.4 */
  fillOpacity?: number
  /** Stroke color for the line. Default: same as fill */
  stroke?: string
  /** Stroke width. Default: 2 */
  strokeWidth?: number
  /** Curve function. Default: curveMonotoneX */
  curve?: CurveFactory
  /** Whether to animate the area. Default: true */
  animate?: boolean
  /** Whether to show the stroke line. Default: true */
  showLine?: boolean
  /** Whether to show highlight segment on hover. Default: true */
  showHighlight?: boolean
  /** Gradient opacity at bottom (0 = fully transparent). Default: 0 */
  gradientToOpacity?: number
  /** Vertical extent of the fill gradient (0-1). `1` fades across the full height. */
  gradientSpan?: number
  /** Fade the area fill (and stroke) toward transparent at the chart edges. Default: false */
  fadeEdges?: FadeEdges
  /** Pulse stroke color while chart is loading. Default: var(--foreground) */
  loadingStroke?: string
  /** Pulse stroke opacity while chart is loading. Default: 0.5 */
  loadingStrokeOpacity?: number
  /** Render scatter-style circle markers at each data point. Default: false */
  showMarkers?: boolean
  /** Marker styling (same options as Scatter). */
  markers?: SeriesPointMarkerStyle
  /** Show smart formatted values above data points. Default: false. */
  showValue?: boolean
  /** Preferred minimum labels per series, subject to available space. Default: 2. */
  valueLabelMinCount?: number
  /** Maximum labels per series. Zero hides labels; omitted uses available width. */
  valueLabelMaxCount?: number
  /** Format values displayed above data points. */
  valueLabelFormatter?: (value: number) => string
  /** Text color for values displayed above data points. Default: same as stroke. */
  valueLabelColor?: string
  /** Fade value labels with the chart edges. Default: false. */
  fadeValueLabels?: boolean
  /** Data index from which the line stroke becomes dashed (inclusive). */
  dashFromIndex?: number
  /** Dash pattern for the tail segment when `dashFromIndex` is set. Default: "6,4" */
  dashArray?: string
  /** Show the loading pulse overlay. Default: follows chart loading phase. */
  loading?: boolean
  /** Override pulse animation mode (loop / exit / enter). */
  loadingPulseMode?: LineLoadingPulseMode
  /** Loading animation: the default traveling `"pulse"`, or a diagonal `"sweep"` shimmer. */
  loadingStyle?: LoadingStyle
}

/**
 * An area series: gradient fill, stroke line, hover highlight and loading
 * overlay, in the React order.
 *
 * Value labels (`showValue`) are drawn by `AreaValueLabels`, which `AreaChart`
 * appends from these props (carried in `ChartChild.props`).
 */
export function Area(props: AreaProps): ChartChild {
  const {
    dataKey,
    yAxisId,
    fill = chartCssVars.linePrimary,
    fillOpacity = 0.4,
    stroke,
    strokeWidth = 2,
    curve = curveMonotoneX,
    animate = true,
    showLine = true,
    showHighlight = true,
    gradientToOpacity = 0,
    gradientSpan = 1,
    fadeEdges = false,
    showMarkers = false,
    markers,
    dashFromIndex,
    dashArray = "6,4",
    loading,
    loadingStroke = chartCssVars.foreground,
    loadingStrokeOpacity = 0.5,
    loadingPulseMode,
    loadingStyle = "pulse"
  } = props
  return {
    kind: "Area",
    layer: "pre",
    props,
    series: {
      dataKey,
      stroke: props.stroke || props.fill || "var(--chart-line-primary, var(--chart-1))",
      strokeWidth: props.strokeWidth || 2,
      yAxisId
    },
    render: (h, ctx) => {
      const { renderData, xScale, innerHeight, innerWidth, xAccessor, lines, chartPhase } = ctx
      const yScale = yScaleFor(ctx, yAxisId)

      const phasePulseMode = resolveLineLoadingPulseMode(chartPhase)
      const pulseMode = loading === false ? null : (loadingPulseMode ?? (loading === true ? "loop" : phasePulseMode))
      const showLoadingPulse = pulseMode != null
      const showSeriesContent = chartPhase === "revealing" || chartPhase === "ready" || chartPhase === "exitingReady"

      const found = lines.findIndex((line) => line.dataKey === dataKey)
      const seriesIndex = found >= 0 ? found : 0

      const uniqueId = `${ctx.id}-${dataKey}`
      const gradientId = `area-gradient-${uniqueId}`
      const strokeGradientId = `area-stroke-gradient-${uniqueId}`
      const edgeMaskId = `area-edge-mask-${uniqueId}`
      const edgeGradientId = `${edgeMaskId}-gradient`

      const isPatternFill = fill.startsWith("url(")
      const showAreaFill = isPatternFill || fillOpacity > 0
      const areaFill = isPatternFill ? fill : `url(#${gradientId})`
      const resolvedStroke = stroke || (isPatternFill ? chartCssVars.linePrimary : fill)

      const getY = (d: Record<string, unknown>) => {
        const value = d[dataKey]
        return typeof value === "number" ? (yScale(value) ?? 0) : 0
      }
      const getX = (d: Record<string, unknown>) => xScale(xAccessor(d)) ?? 0

      const fadeSides = resolveFadeSides(fadeEdges)
      const useViewportEdgeFade = fadeSides.any && !isPatternFill
      let strokePaint = resolvedStroke
      if (!useViewportEdgeFade && fadeSides.any) strokePaint = `url(#${strokeGradientId})`
      const highlightEnabled = showHighlight && showLine && !showLoadingPulse && showSeriesContent
      const showSeriesStroke = showSeriesContent && showLine
      const hasDashTail = resolveDashTailBounds(dashFromIndex, ctx.data.length)
      const visibleStroke = showSeriesStroke && !hasDashTail ? strokePaint : "transparent"
      const shouldMeasurePath = showLine && (showSeriesContent || showLoadingPulse)

      const pathD = linePathD({ data: renderData, curve, x: getX, y: getY })
      const slot = (name: string, value: unknown) => keyed(`area-${dataKey}-${name}`, value)

      const seriesLayers = [
        ...slot(
          "fill",
          showSeriesContent && showAreaFill
            ? h.path.attrs({
                ...areaClosedAttrs(areaClosedD({ data: renderData, curve, x: getX, y: getY, yScale })),
                fill: areaFill
              })
            : null
        ),
        ...slot(
          "line",
          shouldMeasurePath
            ? h.path.attrs(attrsOf({ ...linePathAttrs(pathD), stroke: visibleStroke, "stroke-width": strokeWidth }))
            : null
        ),
        ...keyed(
          `area-${dataKey}-dash-tail`,
          shouldMeasurePath && showSeriesStroke
            ? SeriesDashTailOverlay(h, {
                dashArray,
                dashFromIndex,
                data: ctx.data,
                innerHeight,
                innerWidth,
                pathD,
                stroke: strokePaint,
                strokeWidth,
                xAccessor,
                xScale,
                id: `${uniqueId}-dash-tail`
              })
            : null
        )
      ]

      const sweepLoading = showLoadingPulse && innerWidth > 0 && loadingStyle === "sweep"
      const pulseLoading = showLoadingPulse && innerWidth > 0 && !sweepLoading

      return [
        ...slot(
          "defs",
          AreaGradientDefs(h, {
            edgeGradientId,
            edgeMaskId,
            fadeEdges,
            fill,
            fillOpacity,
            gradientId,
            gradientSpan,
            gradientToOpacity,
            innerHeight,
            innerWidth,
            isPatternFill,
            resolvedStroke,
            strokeGradientId
          })
        ),
        ...slot(
          "dim",
          SeriesHoverDim(
            h,
            ctx,
            { dimOpacity: 0.6, enabled: showHighlight, seriesIndex },
            useViewportEdgeFade ? h.g.attr("mask", `url(#${edgeMaskId})`).children(seriesLayers) : seriesLayers
          )
        ),
        ...slot(
          "highlight",
          SeriesHighlightLayer(h, ctx, {
            enabled: highlightEnabled,
            height: innerHeight,
            d: pathD,
            stroke: resolvedStroke,
            strokeWidth,
            id: `${gradientId}-segment`
          })
        ),
        ...slot(
          "markers",
          showMarkers && showSeriesContent
            ? SeriesMarkers(h, ctx, {
                animate,
                dataKey,
                ...markers,
                fill: markers?.fill ?? resolvedStroke,
                stroke: markers?.stroke ?? markers?.fill ?? resolvedStroke
              })
            : null
        ),
        ...slot(
          "sweep",
          sweepLoading
            ? LineLoadingSweep(h, ctx, {
                curve,
                mode: pulseMode ?? "loop",
                stroke: loadingStroke,
                strokeOpacity: loadingStrokeOpacity,
                strokeWidth,
                withArea: true,
                id: `${uniqueId}-sweep`
              })
            : null
        ),
        ...slot(
          "pulse",
          pulseLoading && showLine && pathD
            ? LineLoadingPulseStroke(h, ctx, {
                mode: pulseMode ?? "loop",
                pathD,
                stroke: loadingStroke,
                strokeOpacity: loadingStrokeOpacity,
                strokeWidth,
                id: `${uniqueId}-pulse`
              })
            : null
        )
      ]
    }
  }
}

export default Area
