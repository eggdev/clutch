import { motionEl } from "@/lib/motion"
import { DEFAULT_CHART_ENTER_TRANSITION } from "./animation"
import type { AnyH } from "./chart-context"

export interface SeriesPointMarkerStyle {
  /** Fill color for the inner circle */
  fill?: string | undefined
  /** Outer ring stroke color. Default: same as `fill` */
  stroke?: string | undefined
  /** Outer ring stroke width in px. Default: 2. Set to 0 to disable. */
  strokeWidth?: number | undefined
  /** Gap between the inner fill and outer ring in px. Default: 2 */
  ringGap?: number | undefined
  /** Optional outer outline beyond the ring. Default: 0 */
  outlineWidth?: number | undefined
  /** Outer outline color. Default: same as `stroke` */
  outlineColor?: string | undefined
  /** Point radius in px. Default: 5 */
  radius?: number | undefined
  /** Dim non-active points while hovering. Default: true */
  fadeOnHover?: boolean | undefined
  /** Opacity for non-hovered points when `fadeOnHover` is true. Default: 0.5 */
  inactiveOpacity?: number | undefined
  /**
   * Blur in px for non-hovered points when `fadeOnHover` is true.
   * Applied once on the dimmed layer (not per dot) for performance. Default: 2
   */
  inactiveBlur?: number | undefined
  /** Initial blur in px during enter animation. Default: 2 */
  enterBlur?: number | undefined
  /** Enlarge the active point while hovering. Default: true */
  showActiveHighlight?: boolean | undefined
}

interface MarkerCirclesOptions {
  fill?: string | undefined
  stroke?: string | undefined
  strokeWidth: number
  ringGap: number
  outlineWidth: number
  outlineColor?: string | undefined
  radius: number
}

function markerCircles(h: AnyH, options: MarkerCirclesOptions) {
  const { fill, stroke, strokeWidth, ringGap, outlineWidth, outlineColor, radius } = options
  const resolvedStroke = stroke ?? fill ?? "currentColor"
  const resolvedOutlineColor = outlineColor ?? resolvedStroke
  const ringOuter = strokeWidth > 0 ? radius + ringGap + strokeWidth : radius
  const outlineRadius = outlineWidth > 0 ? ringOuter + outlineWidth / 2 : 0

  return [
    outlineWidth > 0
      ? h.circle.attrs({
          cx: "0",
          cy: "0",
          fill: "none",
          r: String(outlineRadius),
          stroke: resolvedOutlineColor,
          "stroke-width": String(outlineWidth)
        })
      : null,
    h.circle.attrs({ cx: "0", cy: "0", ...(fill === undefined ? {} : { fill }), r: String(radius) }),
    strokeWidth > 0
      ? h.circle.attrs({
          cx: "0",
          cy: "0",
          fill: "none",
          r: String(radius + ringGap + strokeWidth / 2),
          stroke: resolvedStroke,
          "stroke-width": String(strokeWidth)
        })
      : null
  ]
}

export interface StaticSeriesPointMarkerOptions extends SeriesPointMarkerStyle {
  cx: number
  cy: number
  scale?: number
}

/** `StaticSeriesPointMarker`: a point with its ring and outline, no animation. */
export function StaticSeriesPointMarker(h: AnyH, options: StaticSeriesPointMarkerOptions) {
  const {
    cx,
    cy,
    scale = 1,
    fill,
    stroke,
    strokeWidth = 2,
    ringGap = 2,
    outlineWidth = 0,
    outlineColor,
    radius = 5
  } = options
  // Plain dot (no ring / outline): one positioned circle instead of a
  // translated group. Scaling a lone circle about its centre is the same as
  // scaling its radius.
  if (strokeWidth <= 0 && outlineWidth <= 0) {
    return h.circle.attrs({ cx: String(cx), cy: String(cy), ...(fill === undefined ? {} : { fill }), r: String(radius * scale) })
  }
  return h.g
    .attr("transform", `translate(${cx}, ${cy}) scale(${scale})`)
    .children(markerCircles(h, { fill, stroke, strokeWidth, ringGap, outlineWidth, outlineColor, radius }) as never)
}

export interface SeriesPointMarkerOptions extends SeriesPointMarkerStyle {
  dataKey: string
  index: number
  cx: number
  cy: number
  revealDelay: number
  revealEpoch: number
  enterDuration: number
}

/** `SeriesPointMarker`: the enter marker, used only while the chart reveal runs. */
export function SeriesPointMarker(h: AnyH, options: SeriesPointMarkerOptions) {
  const {
    dataKey,
    index,
    cx,
    cy,
    enterBlur = 2,
    revealDelay,
    revealEpoch,
    enterDuration,
    fill,
    stroke,
    strokeWidth = 2,
    ringGap = 2,
    outlineWidth = 0,
    outlineColor,
    radius = 5
  } = options
  return h.g.attr("transform", `translate(${cx}, ${cy})`).children(
    // motion reads an SVG element's current opacity from its attribute.
    motionEl(h.g.attrs({ opacity: "0" }), {
      initial: { opacity: 0, filter: `blur(${enterBlur}px)`, scale: 1 },
      animate: { opacity: 1, filter: "blur(0rem)", scale: 1 },
      transition: { delay: revealDelay, duration: enterDuration, ease: DEFAULT_CHART_ENTER_TRANSITION.ease } as never
    })
      .key(`${dataKey}-${index}-${revealEpoch}`)
      .children(markerCircles(h, { fill, stroke, strokeWidth, ringGap, outlineWidth, outlineColor, radius }) as never)
  )
}

export function getSeriesMarkerVisualExtent(
  style: Pick<SeriesPointMarkerStyle, "radius" | "strokeWidth" | "ringGap" | "outlineWidth" | "showActiveHighlight">
): number {
  const radius = style.radius ?? 5
  const strokeWidth = style.strokeWidth ?? 2
  const ringGap = style.ringGap ?? 2
  const outlineWidth = style.outlineWidth ?? 0
  const showActiveHighlight = style.showActiveHighlight ?? true
  const ring = strokeWidth > 0 ? ringGap + strokeWidth : 0
  const outline = outlineWidth > 0 ? outlineWidth : 0
  const highlightPad = showActiveHighlight ? radius * 0.35 : 0
  return radius + ring + outline + highlightPad + 2
}
