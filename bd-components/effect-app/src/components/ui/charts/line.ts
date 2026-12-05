import { curveNatural, type CurveFactory } from "./visx-shapes"
import { chartCssVars, type AnyH, type ChartChild, type ChartCtx, settledYScaleFor, yScaleFor } from "./chart-context"
import { keyed } from "./chart-keys"
import { attrsOf } from "./chart-motion"
import type { LoadingStyle } from "./chart-phase"
import {
  type FadeEdges,
  fadeGradientStops,
  horizontalPaintStops,
  type PaintGradientStop,
  resolveFadeSides,
  resolveStrokeGradientStops,
  type StrokeGradient,
  viewportFadeGradientAttrs
} from "./fade-edges"
import { type LineLoadingPulseMode, LineLoadingPulseStroke, resolveLineLoadingPulseMode } from "./line-loading-pulse"
import { LineLoadingSweep } from "./loading-sweep"
import { resolveDashTailBounds } from "./path-stroke-utils"
import { SeriesDashTailOverlay } from "./series-dash-tail-overlay"
import { SeriesHighlightLayer } from "./series-highlight-layer"
import { SeriesMarkers } from "./series-markers"
import type { SeriesPointMarkerStyle } from "./series-point-marker"
import { SeriesHoverDim } from "./series-hover-dim"
import { animatedSeriesPath } from "./use-animated-series-path"
import { computeSeriesPathPoints, seriesPathFromPoints } from "./series-path-utils"
import { linePathAttrs, linePathD } from "./visx-shapes"

/** Soft outer glow drawn as a blurred copy of the stroke behind the line. */
export interface LineGlow {
  /** Gaussian blur radius (SVG `stdDeviation`) in px. Default: 6 */
  blur?: number
  /** Glow opacity (0-1). Default: 0.7 */
  opacity?: number
  /** Glow stroke width in px. Default: 2x `strokeWidth` */
  strokeWidth?: number
}

const DEFAULT_GLOW_BLUR = 6
const DEFAULT_GLOW_OPACITY = 0.7
const DEFAULT_HIGHLIGHT_DIM_OPACITY = 0.3

/** Styling for the hover highlight segment (`showHighlight`). */
export interface LineHighlight {
  /** Segment colour. Default: the line's paint. */
  stroke?: string
  /** Segment colour ramp across the plot, left -> right. Overrides `stroke`. */
  strokeGradient?: StrokeGradient
  /** Segment stroke width in px. Default: the line's `strokeWidth` */
  strokeWidth?: number
  /** Data points either side of the hovered point the segment covers. Default: 1 */
  span?: number
  /** Soft ends: fade the segment in / out over this percentage (0-50) of its width. Default: 0 */
  fadeLength?: number
  /** Glow behind the segment (same options as `glow`). Default: false */
  glow?: boolean | LineGlow
  /** Opacity the rest of the line dims to while hovering. Default: 0.3 */
  dimOpacity?: number
}

export interface LineProps {
  /** Key in data to use for y values */
  dataKey: string
  /** Y-scale group id (Recharts `yAxisId`). Default: `"left"`. */
  yAxisId?: string | number
  /** Stroke color. Default: var(--chart-line-primary, var(--chart-1)) */
  stroke?: string
  /** Stroke width. Default: 2.5 */
  strokeWidth?: number
  /** Curve function. Default: curveNatural */
  curve?: CurveFactory
  /** Whether to animate the line. Default: true */
  animate?: boolean
  /** Fade the line stroke toward transparent at the chart edges. Default: true */
  fadeEdges?: FadeEdges
  /** Horizontal stroke colour gradient across the plot, left -> right. */
  strokeGradient?: StrokeGradient
  /** Soft outer glow. Default: false */
  glow?: boolean | LineGlow
  /** Whether to show highlight segment on hover. Default: true */
  showHighlight?: boolean
  highlight?: LineHighlight
  /** Render scatter-style circle markers at each data point. Default: false */
  showMarkers?: boolean
  /** Marker styling (same options as Scatter). */
  markers?: SeriesPointMarkerStyle
  /** Data index from which the line stroke becomes dashed (inclusive). */
  dashFromIndex?: number
  /** Dash pattern for the tail segment when `dashFromIndex` is set. Default: "6,4" */
  dashArray?: string
  /** Show the loading pulse overlay. Default: follows chart loading phase. */
  loading?: boolean
  /** Stroke color for the loading pulse overlay. Default: var(--foreground) */
  loadingStroke?: string
  /** Loading pulse stroke opacity. Default: 0.5 */
  loadingStrokeOpacity?: number
  /** Override pulse animation mode (loop / exit / enter). */
  loadingPulseMode?: LineLoadingPulseMode
  /** Loading animation: the default traveling `"pulse"`, or a diagonal `"sweep"` shimmer. */
  loadingStyle?: LoadingStyle
  /** Called when a loading pulse cycle completes. Returns the owner's message (like `ChartLegend`'s `onHover`). */
  onLoadingPulseCycleComplete?: () => unknown
}

function resolveLineGlow(glow: boolean | LineGlow, strokeWidth: number): Required<LineGlow> | null {
  if (!glow) return null
  const options = glow === true ? {} : glow
  return {
    blur: options.blur ?? DEFAULT_GLOW_BLUR,
    opacity: options.opacity ?? DEFAULT_GLOW_OPACITY,
    strokeWidth: options.strokeWidth ?? strokeWidth * 2
  }
}

const gradientStops = (h: AnyH, stops: PaintGradientStop[]) =>
  stops.map((stop) =>
    h.stop.attr("offset", stop.offset).style({
      stopColor: stop.color,
      stopOpacity: String(stop.opacity)
    })
  )

/** Resolved hover-highlight paint (`useLineHighlightPaint`). */
function resolveHighlightPaint({
  colorStops,
  enabled,
  glowFilterId,
  gradientId,
  highlight,
  stroke,
  strokeWidth
}: {
  colorStops: ReturnType<typeof resolveStrokeGradientStops>
  enabled: boolean
  glowFilterId: string
  gradientId: string
  highlight: LineHighlight | undefined
  stroke: string
  strokeWidth: number
}) {
  const gradient = highlight?.strokeGradient
  const color = highlight?.stroke
  let stops: PaintGradientStop[] | null = null
  const ownStops = gradient ? resolveStrokeGradientStops(gradient) : null
  if (ownStops) {
    stops = horizontalPaintStops({ color: color ?? stroke, colorStops: ownStops, fadeStops: null })
  } else if (!color && colorStops) {
    stops = horizontalPaintStops({ color: stroke, colorStops, fadeStops: null })
  }
  const width = highlight?.strokeWidth ?? strokeWidth
  const glow = resolveLineGlow(enabled ? (highlight?.glow ?? false) : false, width)
  return {
    stops,
    stroke: stops ? `url(#${gradientId})` : (color ?? stroke),
    strokeWidth: width,
    glowFilter: glow ? { id: glowFilterId, blur: glow.blur } : null,
    segmentGlow: glow
      ? { filter: `url(#${glowFilterId})`, opacity: glow.opacity, strokeWidth: glow.strokeWidth }
      : undefined,
    dimOpacity: highlight?.dimOpacity ?? DEFAULT_HIGHLIGHT_DIM_OPACITY
  }
}

export function glowFilter(h: AnyH, options: { blur: number; id: string; innerHeight: number; innerWidth: number }) {
  // Filter region in user space: a near-flat line has a thin bounding box, so
  // the default objectBoundingBox region would crop the blur vertically.
  const pad = options.blur * 3
  return h.filter
    .attrs({
      "color-interpolation-filters": "sRGB",
      filterUnits: "userSpaceOnUse",
      height: String(options.innerHeight + pad * 2),
      id: options.id,
      width: String(options.innerWidth + pad * 2),
      x: String(-pad),
      y: String(-pad)
    })
    .children(h.el("feGaussianBlur").attr("stdDeviation", String(options.blur)))
}

/**
 * The `<path>` of a line stroke (`LineSeriesStroke`). In the ready phase the
 * path is the data-morph path: a mount owns its `d` (`use-animated-series-path.ts`).
 */
function seriesStroke(
  h: AnyH,
  ctx: ChartCtx,
  options: {
    animate: boolean
    curve: CurveFactory
    dataKey: string
    yAxisId: string | number | undefined
    slot: string
    pathD: string
    filter?: string
    strokeOpacity?: number
    strokeWidth: number
    useDataTransitionPath: boolean
    visibleStroke: string
  }
) {
  const { pathD, filter, strokeOpacity, strokeWidth, useDataTransitionPath, visibleStroke } = options
  if (useDataTransitionPath && pathD) {
    const animated = animatedSeriesPath(h, ctx, {
      dataKey: options.dataKey,
      yAxisId: options.yAxisId,
      curve: options.curve,
      enabled: options.animate,
      slot: options.slot
    })
    return animated.path.attrs(
      attrsOf({
        fill: "none",
        filter,
        stroke: visibleStroke,
        "stroke-linecap": "round",
        "stroke-opacity": strokeOpacity,
        "stroke-width": strokeWidth
      })
    )
  }
  return h.path.attrs(
    attrsOf({
      ...linePathAttrs(pathD),
      filter,
      stroke: visibleStroke,
      "stroke-opacity": strokeOpacity,
      "stroke-width": strokeWidth
    })
  )
}

/**
 * A line series. Renders, in the React order: stroke defs, the hover-dimmed
 * stroke (plus glow), the hover highlight segment and the loading overlay.
 *
 * Not ported: dash tail (`dashFromIndex`), point markers, and the data-change
 * morph (`useAnimatedSeriesPath`): the path jumps to new data.
 */
export function Line(props: LineProps): ChartChild {
  const {
    dataKey,
    yAxisId,
    stroke = chartCssVars.linePrimary,
    strokeWidth = 2.5,
    curve = curveNatural,
    animate = true,
    fadeEdges = true,
    strokeGradient,
    glow = false,
    showHighlight = true,
    highlight,
    showMarkers = false,
    markers,
    dashFromIndex,
    dashArray = "6,4",
    loading,
    loadingStroke = chartCssVars.foreground,
    loadingStrokeOpacity = 0.5,
    loadingPulseMode,
    onLoadingPulseCycleComplete,
    loadingStyle = "pulse"
  } = props
  return {
    kind: "Line",
    layer: "pre",
    series: {
      dataKey,
      stroke: props.stroke || "var(--chart-line-primary, var(--chart-1))",
      strokeWidth: props.strokeWidth || 2.5,
      yAxisId
    },
    ...(onLoadingPulseCycleComplete ? { onPulseCycle: onLoadingPulseCycleComplete } : {}),
    render: (h, ctx) => {
      const { renderData, xScale, innerHeight, innerWidth, xAccessor, lines, chartPhase } = ctx
      const yScale = yScaleFor(ctx, yAxisId)
      const useDataTransitionPath = animate && chartPhase === "ready"

      const phasePulseMode = resolveLineLoadingPulseMode(chartPhase)
      const pulseMode = loading === false ? null : (loadingPulseMode ?? (loading === true ? "loop" : phasePulseMode))
      const showLoadingPulse = pulseMode != null
      const effectiveShowHighlight = showHighlight && !showLoadingPulse

      const found = lines.findIndex((line) => line.dataKey === dataKey)
      const seriesIndex = found >= 0 ? found : 0

      const idBase = `${ctx.id}-${dataKey}`
      const gradientId = `line-gradient-${idBase}`
      const highlightGradientId = `${gradientId}-highlight`
      const glowFilterId = `line-glow-${idBase}`

      const getY = (d: Record<string, unknown>) => {
        const value = d[dataKey]
        return typeof value === "number" ? (yScale(value) ?? 0) : 0
      }
      const points = computeSeriesPathPoints(renderData, xAccessor, xScale, yScale, dataKey)
      const pathD = linePathD({
        data: renderData,
        curve,
        x: (d) => xScale(xAccessor(d)) ?? 0,
        y: getY
      })
      const animatedPathD = useDataTransitionPath ? seriesPathFromPoints(points, curve as never) : ""
      void settledYScaleFor

      const colorStops = resolveStrokeGradientStops(strokeGradient)
      const sides = resolveFadeSides(fadeEdges)
      const paintStops =
        sides.any || colorStops
          ? horizontalPaintStops({
              color: stroke,
              colorStops,
              fadeStops: sides.any ? fadeGradientStops(sides) : null
            })
          : null
      const highlightPaint = resolveHighlightPaint({
        colorStops,
        enabled: effectiveShowHighlight,
        glowFilterId: `${glowFilterId}-highlight`,
        gradientId: highlightGradientId,
        highlight,
        stroke,
        strokeWidth
      })
      const lineStroke = paintStops ? `url(#${gradientId})` : stroke
      const glowOptions = resolveLineGlow(glow, strokeWidth)
      const showSeriesStroke = chartPhase === "revealing" || chartPhase === "ready" || chartPhase === "exitingReady"
      const hasDashTail = resolveDashTailBounds(dashFromIndex, ctx.data.length)
      const visibleStroke = showSeriesStroke && !hasDashTail ? lineStroke : "transparent"

      const defsChildren: unknown[] = []
      if (paintStops) {
        defsChildren.push(
          h.linearGradient
            .attr("id", gradientId)
            .attrs(attrsOf(viewportFadeGradientAttrs(innerWidth)))
            .children(gradientStops(h, paintStops))
        )
      }
      if (highlightPaint.stops) {
        defsChildren.push(
          h.linearGradient
            .attr("id", highlightGradientId)
            .attrs(attrsOf(viewportFadeGradientAttrs(innerWidth)))
            .children(gradientStops(h, highlightPaint.stops))
        )
      }
      if (glowOptions) {
        defsChildren.push(glowFilter(h, { blur: glowOptions.blur, id: glowFilterId, innerHeight, innerWidth }))
      }
      if (highlightPaint.glowFilter) {
        defsChildren.push(
          glowFilter(h, {
            blur: highlightPaint.glowFilter.blur,
            id: highlightPaint.glowFilter.id,
            innerHeight,
            innerWidth
          })
        )
      }

      const sweepLoading = showLoadingPulse && innerWidth > 0 && loadingStyle === "sweep"
      const pulseLoading = showLoadingPulse && innerWidth > 0 && !sweepLoading

      const slot = (name: string, value: unknown) => keyed(`line-${dataKey}-${name}`, value)
      return [
        ...slot("defs", defsChildren.length > 0 ? h.defs.children(defsChildren as never) : null),
        ...slot(
          "dim",
          SeriesHoverDim(h, ctx, { dimOpacity: highlightPaint.dimOpacity, enabled: effectiveShowHighlight, seriesIndex }, [
            ...keyed(
              `line-${dataKey}-stroke${useDataTransitionPath ? "-morph" : ""}`,
              glowOptions && showSeriesStroke
                ? seriesStroke(h, ctx, {
                    animate,
                    curve,
                    dataKey,
                    yAxisId,
                    slot: "glow",
                    pathD,
                    filter: `url(#${glowFilterId})`,
                    strokeOpacity: glowOptions.opacity,
                    strokeWidth: glowOptions.strokeWidth,
                    useDataTransitionPath,
                    visibleStroke: lineStroke
                  })
                : null
            ),
            ...keyed(
              useDataTransitionPath ? "line-base-morph" : "line-base",
              seriesStroke(h, ctx, { animate, curve, dataKey, yAxisId, slot: "base", pathD, strokeWidth, useDataTransitionPath, visibleStroke })
            ),
            ...keyed(
              `line-dash-tail${useDataTransitionPath ? "-morph" : ""}`,
              SeriesDashTailOverlay(h, {
                dashArray,
                dashFromIndex,
                data: ctx.data,
                innerHeight,
                innerWidth,
                pathD: animatedPathD || pathD,
                stroke: lineStroke,
                strokeWidth,
                xAccessor,
                xScale,
                id: `${idBase}-dash-tail`,
                morphPaths:
                  useDataTransitionPath && pathD
                    ? (dashFrac) => ({
                        head: animatedSeriesPath(h, ctx, { dataKey, yAxisId, curve, enabled: animate, slot: "dash-head", dashFrac }).path,
                        tail: animatedSeriesPath(h, ctx, { dataKey, yAxisId, curve, enabled: animate, slot: "dash-tail" }).path
                      })
                    : undefined
              })
            )
          ])
        ),
        ...slot("markers", showMarkers
          ? SeriesMarkers(h, ctx, {
              animate,
              dataKey,
              ...markers,
              fill: markers?.fill ?? stroke,
              stroke: markers?.stroke ?? markers?.fill ?? stroke
            })
          : null),
        ...slot(
          "highlight",
          SeriesHighlightLayer(h, ctx, {
            enabled: effectiveShowHighlight,
            fadeLength: highlight?.fadeLength,
            glow: highlightPaint.segmentGlow,
            height: innerHeight,
            d: pathD,
            morphPaths:
              useDataTransitionPath && pathD
                ? () => ({
                    highlight: animatedSeriesPath(h, ctx, { dataKey, yAxisId, curve, enabled: animate, slot: "highlight" }).path,
                    glow: animatedSeriesPath(h, ctx, { dataKey, yAxisId, curve, enabled: animate, slot: "highlight-glow" }).path
                  })
                : undefined,
            span: highlight?.span,
            stroke: highlightPaint.stroke,
            strokeWidth: highlightPaint.strokeWidth,
            id: `${gradientId}-segment`
          })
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
                dataKey: onLoadingPulseCycleComplete ? dataKey : undefined,
                yAxisId,
                id: `${idBase}-sweep`
              })
            : null
        ),
        ...slot(
          "pulse",
          pulseLoading && pathD
            ? LineLoadingPulseStroke(h, ctx, {
                mode: pulseMode ?? "loop",
                pathD,
                dataKey: onLoadingPulseCycleComplete ? dataKey : undefined,
                stroke: loadingStroke,
                strokeOpacity: loadingStrokeOpacity,
                strokeWidth,
                id: `${idBase}-pulse`
              })
            : null
        )
      ]
    }
  }
}

export default Line
