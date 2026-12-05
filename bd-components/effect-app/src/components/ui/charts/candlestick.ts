import type { Transition } from "@/lib/motion"
import { barMotion, barMotionAttrs, barMotionStyle } from "./bar-motion"
import { type AnyH, type ChartChild, type ChartCtx, chartCssVars } from "./chart-context"

const DEFAULT_POSITIVE = "url(#candlestick-positive)"
const DEFAULT_NEGATIVE = "url(#candlestick-negative)"

const SOLID_POSITIVE = "var(--chart-positive, var(--chart-positive, var(--chart-2)))"
const SOLID_NEGATIVE = "var(--chart-negative, var(--chart-negative, var(--destructive)))"
const WICK_WIDTH = 1.5

export interface CandlestickProps {
  /** Whether to animate the candlesticks. Default: true */
  animate?: boolean | undefined
  /** Fill for positive (close >= open) candles. Color or url(#gradient). Default: --chart-positive (emerald) */
  positiveFill?: string | undefined
  /** Fill for negative candles. Color or url(#gradient). Default: --chart-negative (red) */
  negativeFill?: string | undefined
  /** Optional pattern URL for the body only: drawn solid first, then the pattern overlaid. */
  bodyPatternPositive?: string | undefined
  /** Optional pattern URL for negative candle body. */
  bodyPatternNegative?: string | undefined
  /** Inner border width on the body (drawn inside so it does not expand the shape). Default: 0 (off). */
  insideStrokeWidth?: number | undefined
  /** Opacity when another candle is hovered. Default: 0.3 */
  fadedOpacity?: number | undefined
  /** Dim non-hovered candles on hover. Default: true */
  showHoverFade?: boolean | undefined
}

interface CandleGeometry {
  time: number
  centerX: number
  bodyTop: number
  bodyHeight: number
  bodyLeft: number
  candleWidth: number
  wickTop: number
  wickHeight: number
  wickLeft: number
  bodySolidFill: string
  wickFill: string
  bodyPattern?: string | undefined
  insideStrokeWidth: number
  isPositive: boolean
}

const getSolidColor = (isPositive: boolean): string => (isPositive ? SOLID_POSITIVE : SOLID_NEGATIVE)

function computeGeometries(
  renderData: Record<string, unknown>[],
  xScale: (value: Date) => number | undefined,
  yScale: (value: number) => number | undefined,
  xAccessor: (d: Record<string, unknown>) => Date,
  candleWidth: number,
  positiveFill: string,
  negativeFill: string,
  bodyPatternPositive: string | undefined,
  bodyPatternNegative: string | undefined,
  insideStrokeWidth: number
): CandleGeometry[] {
  return renderData.map((d) => {
    const date = xAccessor(d)
    const open = d.open as number
    const high = d.high as number
    const low = d.low as number
    const close = d.close as number
    const centerX = xScale(date) ?? 0
    const yHigh = yScale(high) ?? 0
    const yLow = yScale(low) ?? 0
    const yOpen = yScale(open) ?? 0
    const yClose = yScale(close) ?? 0
    const bodyTop = Math.min(yOpen, yClose)
    const bodyHeight = Math.abs(yClose - yOpen) || 1
    const bodyLeft = centerX - candleWidth / 2
    const wickTop = Math.min(yHigh, yLow)
    const wickHeight = Math.abs(yLow - yHigh) || 1
    const isPositive = close >= open
    const fill = isPositive ? positiveFill : negativeFill
    const bodyPattern = isPositive ? bodyPatternPositive : bodyPatternNegative
    const hasPatternOverlay = Boolean(bodyPattern)
    const bodySolidFill = hasPatternOverlay ? getSolidColor(isPositive) : fill
    return {
      time: date.getTime(),
      centerX,
      bodyTop,
      bodyHeight,
      bodyLeft,
      candleWidth,
      wickTop,
      wickHeight,
      wickLeft: centerX - WICK_WIDTH / 2,
      bodySolidFill,
      wickFill: hasPatternOverlay ? bodySolidFill : fill,
      bodyPattern: hasPatternOverlay ? bodyPattern : undefined,
      insideStrokeWidth,
      isPositive
    }
  })
}

function geometryDimOpacity(
  geometry: CandleGeometry,
  fadedOpacity: number,
  legendHoveredIndex: number | null,
  hoveredTime: number | null
): number {
  if (legendHoveredIndex !== null) {
    const dimFromLegend =
      (legendHoveredIndex === 0 && !geometry.isPositive) || (legendHoveredIndex === 1 && geometry.isPositive)
    return dimFromLegend ? fadedOpacity : 1
  }
  if (hoveredTime !== null && geometry.time !== hoveredTime) return fadedOpacity
  return 1
}

/** Wick, body, optional pattern overlay and inside stroke of one candle. */
function candleBody(h: AnyH, g: CandleGeometry) {
  return [
    h.rect
      .attrs({
        fill: g.wickFill,
        height: String(g.wickHeight),
        width: String(WICK_WIDTH),
        x: String(g.wickLeft),
        y: String(g.wickTop)
      })
      .key("wick"),
    h.rect
      .attrs({
        fill: g.bodySolidFill,
        height: String(g.bodyHeight),
        rx: "1",
        ry: "1",
        stroke: g.bodySolidFill,
        "stroke-width": "1",
        width: String(g.candleWidth),
        x: String(g.bodyLeft),
        y: String(g.bodyTop)
      })
      .key("body"),
    g.bodyPattern
      ? h.rect
          .attrs({
            fill: g.bodyPattern,
            height: String(g.bodyHeight),
            rx: "1",
            ry: "1",
            width: String(g.candleWidth),
            x: String(g.bodyLeft),
            y: String(g.bodyTop)
          })
          .key("pattern")
      : null,
    g.insideStrokeWidth > 0
      ? h.rect
          .attrs({
            fill: "none",
            height: String(Math.max(0, g.bodyHeight - g.insideStrokeWidth)),
            rx: "1",
            ry: "1",
            stroke: g.bodySolidFill,
            "stroke-width": String(g.insideStrokeWidth),
            width: String(Math.max(0, g.candleWidth - g.insideStrokeWidth)),
            x: String(g.bodyLeft + g.insideStrokeWidth / 2),
            y: String(g.bodyTop + g.insideStrokeWidth / 2)
          })
          .key("inside")
      : null
  ]
}

/** A candle that is still playing its enter animation (`AnimatedCandle`). */
function animatedCandle(h: AnyH, ctx: ChartCtx, g: CandleGeometry, delay: number, enter: Transition) {
  const wickCenterY = g.wickTop + g.wickHeight / 2
  const wickOrigin = `${g.centerX}px ${wickCenterY}px`
  // motion replaces a style `transformOrigin` on a transformed SVG element with `50% 50%` of its fill box.
  const scale = () => ({
    ...barMotionStyle({ sy: 0 }),
    "transform-origin": "50% 50%",
    "transform-box": "fill-box"
  })
  const grow = barMotion({ from: { sy: 0 }, to: { sy: 1 }, enterTransition: enter, delaySeconds: delay })
  return h.g
    .attrs(barMotionAttrs({ opacity: 0 }))
    .style({ transformOrigin: wickOrigin })
    .key(`candle-enter-${g.time}-${ctx.revealEpoch}`)
    .onMount(
      barMotion({
        from: { opacity: 0 },
        to: { opacity: 1 },
        enterTransition: enter,
        delaySeconds: delay,
        keyTransitions: { opacity: { duration: 0.15 } }
      })
    )
    .children(
      h.rect
        .attrs({
          fill: g.wickFill,
          height: String(g.wickHeight),
          width: String(WICK_WIDTH),
          x: String(g.wickLeft),
          y: String(g.wickTop)
        })
        .style(scale())
        .key("wick")
        .onMount(grow),
      h.rect
        .attrs({
          fill: g.bodySolidFill,
          height: String(g.bodyHeight),
          rx: "1",
          ry: "1",
          stroke: g.bodySolidFill,
          "stroke-width": "1",
          width: String(g.candleWidth),
          x: String(g.bodyLeft),
          y: String(g.bodyTop)
        })
        .style(scale())
        .key("body")
        .onMount(grow),
      g.bodyPattern
        ? h.rect
            .attrs({
              fill: g.bodyPattern,
              height: String(g.bodyHeight),
              rx: "1",
              ry: "1",
              width: String(g.candleWidth),
              x: String(g.bodyLeft),
              y: String(g.bodyTop)
            })
            .style(scale())
            .key("pattern")
            .onMount(grow)
        : null
    )
}

const DEFAULT_ENTER: Transition = { type: "spring", duration: 0.8, bounce: 0.15 }

export function renderCandlestick(h: AnyH, ctx: ChartCtx, props: CandlestickProps) {
  const {
    animate = true,
    positiveFill = DEFAULT_POSITIVE,
    negativeFill = DEFAULT_NEGATIVE,
    bodyPatternPositive,
    bodyPatternNegative,
    insideStrokeWidth = 0,
    fadedOpacity = 0.3,
    showHoverFade = true
  } = props
  const { data, xScale, yScale, xAccessor, animationDuration, isLoaded, columnWidth } = ctx
  const candleWidth = Math.min(ctx.candle?.bandWidth ?? columnWidth * 0.8, columnWidth)
  const build = (rows: Record<string, unknown>[]) =>
    computeGeometries(
      rows,
      xScale as never,
      yScale as never,
      xAccessor,
      candleWidth,
      positiveFill,
      negativeFill,
      bodyPatternPositive,
      bodyPatternNegative,
      insideStrokeWidth
    )
  const geometries = build(data)
  const hoveredCandleIndex = ctx.tooltipData?.index ?? null
  const hoveredPoint = hoveredCandleIndex == null ? undefined : data[hoveredCandleIndex]
  const hoveredTime = hoveredPoint ? xAccessor(hoveredPoint).getTime() : null
  const highlightGeometry = hoveredPoint ? (build([hoveredPoint])[0] ?? null) : null

  if (animate && !isLoaded) {
    const enter = ctx.enterTransition ?? DEFAULT_ENTER
    const staggerDelayMs = data.length > 0 ? (animationDuration * 0.6) / data.length : 0
    return h.g
      .class("chart-candlesticks")
      .children(geometries.map((g, index) => animatedCandle(h, ctx, g, (index * staggerDelayMs) / 1000, enter)))
  }

  const dimHovered = showHoverFade ? hoveredTime : null
  return h.g.class("chart-candlesticks").children(
    geometries.map((g) =>
      h.g
        .attr("opacity", String(geometryDimOpacity(g, fadedOpacity, ctx.legendHoveredIndex, dimHovered)))
        .style({ transition: "opacity 0.15s ease-in-out" })
        .key(`body-${g.time}`)
        .children(candleBody(h, g))
    ),
    highlightGeometry ? h.g.key("highlight").children(candleBody(h, highlightGeometry)) : null
  )
}

/** `Candlestick({ ... })`: the candles of a `CandlestickChart`. */
export function Candlestick(props: CandlestickProps = {}): ChartChild {
  return {
    kind: "Candlestick",
    layer: "pre",
    series: { dataKey: "close", stroke: chartCssVars.linePrimary, strokeWidth: 0 },
    props,
    render: (h, ctx) => renderCandlestick(h, ctx, props)
  }
}

export default Candlestick
