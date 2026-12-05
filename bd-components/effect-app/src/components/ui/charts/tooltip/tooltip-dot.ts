import { chartCssVars, type AnyH } from "../chart-context"
import { DEFAULT_CHART_CONFIG, type SpringConfig } from "../chart-config-context"
import { springTo } from "../chart-motion"

export interface TooltipDotOptions {
  /** Live position. */
  x: number
  y: number
  /** Position at the start of this hover (the element renders it and springs to `x`, `y`). */
  anchorX: number
  anchorY: number
  color: string
  /** Core dot radius; half-extent for ring squares. Default: 5 */
  size?: number
  strokeColor?: string
  /** `dot`: outline width around the core (default `0`). `ring`: ring stroke width (default `1.5`). */
  strokeWidth?: number | undefined
  /** `dot` variant: halo radius as a multiple of `size`. `0` hides it. Default: 2.6 */
  haloScale?: number | undefined
  /** `dot` variant: halo opacity (0-1). Default: 0.3 */
  haloOpacity?: number | undefined
  /** `dot` variant: Gaussian blur (px) on the halo. Default: 0 */
  haloBlur?: number | undefined
  variant?: "dot" | "ring"
  /** Ring corner radius as a fraction of side length (0 = square, 0.5 = circle). */
  cornerRadiusFraction?: number | undefined
  springConfig?: SpringConfig | undefined
  /** Animate position with a spring. Default: true */
  animate?: boolean
  /** Unique id for the halo blur filter. */
  filterId: string
}

const DEFAULT_HALO_SCALE = 2.6
const DEFAULT_HALO_OPACITY = 0.3
/** Entrance spring for the core + halo radius (position uses the tooltip spring). */
const HALO_SPRING = { stiffness: 420, damping: 28 } as const

function ringCornerRadius(halfExtent: number, cornerRadiusFraction: number): number {
  const side = halfExtent * 2
  return side * Math.max(0, Math.min(0.5, cornerRadiusFraction))
}

/** `TooltipDot`: the dot (or ring) that follows the hovered point. */
export function TooltipDot(h: AnyH, options: TooltipDotOptions) {
  const {
    x,
    y,
    anchorX,
    anchorY,
    color,
    size = 5,
    strokeColor = chartCssVars.background,
    strokeWidth,
    haloScale = DEFAULT_HALO_SCALE,
    haloOpacity = DEFAULT_HALO_OPACITY,
    haloBlur = 0,
    variant = "dot",
    cornerRadiusFraction = 0.25,
    springConfig,
    animate = true,
    filterId
  } = options
  const effectiveSpring = springConfig ?? DEFAULT_CHART_CONFIG.tooltipSpring
  const spring = { stiffness: effectiveSpring.stiffness, damping: effectiveSpring.damping }

  if (variant === "ring") {
    const ringStrokeWidth = strokeWidth ?? 1.5
    const side = size * 2
    const rx = ringCornerRadius(size, cornerRadiusFraction)
    const base = {
      fill: "transparent",
      height: String(side),
      rx: String(rx),
      ry: String(rx),
      stroke: color,
      "stroke-width": String(ringStrokeWidth),
      width: String(side)
    }
    if (animate) {
      return h.rect
        .attrs({ ...base, x: String(anchorX - size), y: String(anchorY - size) })
        .onMount(
          springTo({
            tracks: [
              { kind: "attr", name: "x", target: x - size, ...spring },
              { kind: "attr", name: "y", target: y - size, ...spring }
            ]
          })
        )
    }
    return h.rect.attrs({ ...base, x: String(x - size), y: String(y - size) })
  }

  const outlineWidth = strokeWidth ?? 0
  const outline = outlineWidth > 0 ? { stroke: strokeColor, "stroke-width": String(outlineWidth) } : {}
  const haloRadius = Math.max(0, size * haloScale)
  const showHalo = haloRadius > size && haloOpacity > 0
  const blurHalo = showHalo && haloBlur > 0
  const haloFilter = blurHalo ? `url(#${filterId})` : undefined
  // Filter region: 3x the halo's bounding box leaves room for the blur's falloff.
  const haloFilterDefs = blurHalo
    ? h.defs.children(
        h.filter
          .attrs({ height: "300%", id: filterId, width: "300%", x: "-100%", y: "-100%" })
          .children(h.el("feGaussianBlur").attr("stdDeviation", String(haloBlur)))
      )
    : null

  if (!animate) {
    return h.g.children(
      haloFilterDefs,
      showHalo
        ? h.circle.attrs({
            cx: String(x),
            cy: String(y),
            fill: color,
            "fill-opacity": String(haloOpacity),
            ...(haloFilter ? { filter: haloFilter } : {}),
            r: String(haloRadius)
          })
        : null,
      h.circle.attrs({ cx: String(x), cy: String(y), fill: color, r: String(size), ...outline })
    )
  }

  const positionTracks = [
    { kind: "attr" as const, name: "cx", target: x, ...spring },
    { kind: "attr" as const, name: "cy", target: y, ...spring }
  ]
  return h.g.children(
    haloFilterDefs,
    showHalo
      ? h.circle
          .attrs({
            cx: String(anchorX),
            cy: String(anchorY),
            fill: color,
            "fill-opacity": String(haloOpacity),
            ...(haloFilter ? { filter: haloFilter } : {}),
            r: String(size)
          })
          .onMount(
            springTo({
              tracks: positionTracks,
              enter: [{ kind: "attr", name: "r", from: size, to: haloRadius, ...HALO_SPRING }]
            })
          )
      : null,
    h.circle
      .attrs({ cx: String(anchorX), cy: String(anchorY), fill: color, r: String(size * 0.5), ...outline })
      .onMount(
        springTo({
          tracks: positionTracks,
          enter: [{ kind: "attr", name: "r", from: size * 0.5, to: size, ...HALO_SPRING }]
        })
      )
  )
}
