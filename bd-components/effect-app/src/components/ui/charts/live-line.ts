import { motionEl } from "@/lib/motion"
import { type AnyH, type ChartChild, type ChartCtx, chartCssVars } from "./chart-context"
import {
  areaClosedAttrs,
  areaClosedD,
  type CurveFactory,
  curveMonotoneX,
  linePathAttrs,
  linePathD
} from "./visx-shapes"

export type Momentum = "up" | "down" | "flat"

export interface MomentumColors {
  up: string
  down: string
  flat: string
}

export function detectMomentum(data: Record<string, unknown>[], dataKey: string, lookback = 20): Momentum {
  if (data.length < 5) return "flat"
  const start = Math.max(0, data.length - lookback)
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (let i = start; i < data.length; i++) {
    const v = data[i]?.[dataKey]
    if (typeof v === "number") {
      if (v < min) min = v
      if (v > max) max = v
    }
  }
  const range = max - min
  if (range === 0) return "flat"
  const tailStart = Math.max(start, data.length - 5)
  const first = (data[tailStart]?.[dataKey] as number) ?? 0
  const last = (data.at(-1)?.[dataKey] as number) ?? 0
  const delta = last - first
  const threshold = range * 0.12
  if (delta > threshold) return "up"
  if (delta < -threshold) return "down"
  return "flat"
}

export interface LiveLineProps {
  /** Key in data to use for y values */
  dataKey: string
  /** Stroke color. Default: var(--chart-line-primary, var(--chart-1)) */
  stroke?: string | undefined
  /** Stroke width. Default: 2 */
  strokeWidth?: number | undefined
  /** Curve function. Default: curveMonotoneX */
  curve?: CurveFactory | undefined
  /** Show gradient fill under the curve. Default: true */
  fill?: boolean | undefined
  /** Show pulsing live dot at the right edge. Default: true */
  pulse?: boolean | undefined
  /** Radius of the live dot. Default: 4 */
  dotSize?: number | undefined
  /** Show value badge pill at the live tip. Default: true */
  badge?: boolean | undefined
  /** Value label formatter for the badge */
  formatValue?: ((v: number) => string) | undefined
  /**
   * When set, the line/fill color changes based on momentum direction.
   * Overrides `stroke` for the line and fill (dot always uses momentum colors).
   */
  momentumColors?: MomentumColors | undefined
}

/** `LiveLine`: the streaming series of a `LiveLineChart`. */
export function LiveLine(props: LiveLineProps): ChartChild {
  return { kind: "LiveLine", layer: "pre", props, render: (h, ctx, index) => renderLiveLine(h, ctx, props, index) }
}

function renderLiveLine(h: AnyH, ctx: ChartCtx, props: LiveLineProps, index: number) {
  const {
    dataKey,
    stroke = chartCssVars.linePrimary,
    strokeWidth = 2,
    curve = curveMonotoneX,
    fill = true,
    pulse = true,
    dotSize = 4,
    badge = true,
    formatValue = (v: number) => v.toFixed(2),
    momentumColors
  } = props
  const { data, xScale, yScale, innerWidth, innerHeight, xAccessor, lines, tooltipData } = ctx

  const isScrubbing = tooltipData !== null

  const uid = `${ctx.id}-${index}`
  const gradientId = `live-line-grad-${uid}`
  const areaGradientId = `live-area-grad-${uid}`
  const fadeId = `live-fade-${uid}`
  const fadeMaskId = `live-fade-mask-${uid}`

  const getX = (d: Record<string, unknown>) => xScale(xAccessor(d)) ?? 0
  const getY = (d: Record<string, unknown>) => {
    const v = d[dataKey]
    return typeof v === "number" ? (yScale(v) ?? 0) : 0
  }

  // The second-to-last point is the "now" position (live tip).
  // The last point is the queued future point for the fade-out zone.
  const nowPoint = data.length >= 2 ? data.at(-2) : data.at(-1)
  const liveValue = nowPoint && typeof nowPoint[dataKey] === "number" ? (nowPoint[dataKey] as number) : 0

  const liveDotX = nowPoint ? (xScale(xAccessor(nowPoint)) ?? 0) : innerWidth
  const liveDotY = yScale(liveValue) ?? 0

  const momentum = detectMomentum(data, dataKey)

  const defaultMomentumColors: MomentumColors = { up: "var(--chart-1)", down: "var(--chart-5)", flat: stroke }
  const dotMomentumColors = momentumColors ?? defaultMomentumColors
  const dotColor = dotMomentumColors[momentum]

  // Find the line config for this dataKey to get the resolved stroke
  const lineConfig = lines.find((l) => l.dataKey === dataKey)
  const baseStroke = lineConfig?.stroke ?? stroke
  const resolvedStroke = momentumColors ? momentumColors[momentum] : baseStroke

  const label = formatValue(liveValue)
  const stop = (offset: string, color: string, opacity: number) =>
    h.el("stop").attrs({ offset, "stop-color": color, "stop-opacity": String(opacity) })

  const defs = h.defs.key(`live-defs-${uid}`).children(
    h.el("linearGradient").attrs({ id: gradientId, x1: "0", x2: "0", y1: "0", y2: "1" }).children(
      stop("0%", resolvedStroke, 1),
      stop("100%", resolvedStroke, 0.6)
    ),
    h.el("linearGradient").attrs({ id: areaGradientId, x1: "0", x2: "0", y1: "0", y2: "1" }).children(
      stop("0%", resolvedStroke, 0.1),
      stop("100%", resolvedStroke, 0)
    ),
    h.el("linearGradient").attrs({ id: fadeId, x1: "0", x2: "1", y1: "0", y2: "0" }).children(
      stop("0%", "white", 0),
      stop("4%", "white", 1),
      liveDotX < innerWidth - 1
        ? [stop(`${(liveDotX / innerWidth) * 100}%`, "white", 1), stop("100%", "white", 0)]
        : stop("100%", "white", 1)
    ),
    h.mask
      .attr("id", fadeMaskId)
      .children(
        h.rect.attrs({
          fill: `url(#${fadeId})`,
          height: String(innerHeight + 40),
          width: String(innerWidth),
          x: "0",
          y: "-20"
        })
      )
  )

  const area =
    fill && data.length > 1
      ? h.g.key(`live-area-${uid}`).attr("mask", `url(#${fadeMaskId})`).children(
          h.path.attrs({
            ...areaClosedAttrs(areaClosedD({ curve, data, x: getX, y: getY, yScale })),
            fill: `url(#${areaGradientId})`,
            "stroke-width": "0"
          })
        )
      : ""

  const line =
    data.length > 1
      ? h.g.key(`live-line-${uid}`).attr("mask", `url(#${fadeMaskId})`).children(
          h.path.attrs({
            ...linePathAttrs(linePathD({ curve, data, x: getX, y: getY })),
            stroke: `url(#${gradientId})`,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "stroke-width": String(strokeWidth)
          })
        )
      : ""

  const dashed = h.line.key(`live-dash-${uid}`).attrs({
    opacity: "0.25",
    stroke: resolvedStroke,
    "stroke-dasharray": "4,4",
    "stroke-width": "1",
    x1: "0",
    x2: String(innerWidth),
    y1: String(liveDotY),
    y2: String(liveDotY)
  })

  const indicator = motionEl(h.g.key(`live-indicator-${uid}`).attrs({ opacity: "1" }), {
    initial: { opacity: 1 },
    animate: { opacity: isScrubbing ? 0.25 : 1 },
    transition: { duration: 0.3, ease: "easeInOut" }
  }).children(
    // Pulsing dot
    h.g.key("dot").children(
      pulse
        ? h.circle
            .attrs({
              cx: String(liveDotX),
              cy: String(liveDotY),
              fill: "none",
              opacity: "0.4",
              r: String(dotSize * 2),
              stroke: dotColor,
              "stroke-width": "1.5"
            })
            .children(
              h.el("animate").attrs({
                attributeName: "r",
                dur: "1.5s",
                from: String(dotSize),
                repeatCount: "indefinite",
                to: String(dotSize * 3.5)
              }),
              h.el("animate").attrs({
                attributeName: "opacity",
                dur: "1.5s",
                from: "0.5",
                repeatCount: "indefinite",
                to: "0"
              })
            )
        : "",
      h.circle.attrs({
        cx: String(liveDotX),
        cy: String(liveDotY),
        fill: dotColor,
        opacity: "0.1",
        r: String(dotSize + 2)
      }),
      h.circle.attrs({
        cx: String(liveDotX),
        cy: String(liveDotY),
        fill: dotColor,
        r: String(dotSize),
        stroke: chartCssVars.background,
        "stroke-width": "2"
      })
    ),
    // Badge: popover vars so text is never white-on-white
    badge
      ? h.g.key("badge").attr("transform", `translate(${liveDotX + 12},${liveDotY})`).children(
          h.rect.attrs({
            fill: "var(--popover)",
            height: "24",
            opacity: "0.95",
            rx: "6",
            width: String(label.length * 7.5 + 16),
            x: "0",
            y: "-12"
          }),
          h.el("text")
            .attrs({
              fill: "var(--popover-foreground)",
              "font-family": "SF Mono, Menlo, Monaco, monospace",
              "font-size": "11",
              "font-weight": "500",
              x: "8",
              y: "4"
            })
            .children(label)
        )
      : ""
  )

  return [defs, area, line, dashed, indicator]
}

export default LiveLine
