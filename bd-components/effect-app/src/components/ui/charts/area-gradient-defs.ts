import type { AnyH } from "./chart-context"
import { attrsOf } from "./chart-motion"
import { type FadeEdges, fadeGradientStops, resolveFadeSides, viewportFadeGradientAttrs } from "./fade-edges"

export interface AreaGradientDefsOptions {
  gradientId: string
  strokeGradientId: string
  edgeMaskId: string
  edgeGradientId: string
  fill: string
  fillOpacity: number
  gradientToOpacity: number
  /** 0-1: where the bottom stop sits (1 = full-height gradient). */
  gradientSpan?: number
  resolvedStroke: string
  isPatternFill: boolean
  fadeEdges: FadeEdges
  innerWidth: number
  innerHeight: number
}

export function AreaGradientDefs(h: AnyH, options: AreaGradientDefsOptions) {
  const {
    gradientId,
    strokeGradientId,
    edgeMaskId,
    edgeGradientId,
    fill,
    fillOpacity,
    gradientToOpacity,
    gradientSpan = 1,
    resolvedStroke,
    isPatternFill,
    fadeEdges,
    innerWidth,
    innerHeight
  } = options
  const sides = resolveFadeSides(fadeEdges)
  // Stroke gradient mirrors the area's edge fade so the line doesn't pop in
  // past the faded fill.
  const strokeStops = sides.any ? fadeGradientStops(sides) : null
  const showEdgeMask = sides.any && !isPatternFill
  const edgeStops = showEdgeMask ? fadeGradientStops(sides) : null
  const span = Math.min(1, Math.max(0.01, gradientSpan))
  const midOffset = `${span * 100}%`

  const stop = (offset: string, color: string, opacity: number) =>
    h.stop.attr("offset", offset).style({ stopColor: color, stopOpacity: String(opacity) })

  return h.defs.children(
    isPatternFill
      ? null
      : h.linearGradient
          .attrs({ id: gradientId, x1: "0%", x2: "0%", y1: "0%", y2: "100%" })
          .children(
            stop("0%", fill, fillOpacity),
            stop(midOffset, fill, gradientToOpacity),
            span < 1 ? stop("100%", fill, gradientToOpacity) : null
          ),
    strokeStops
      ? h.linearGradient
          .attr("id", strokeGradientId)
          .attrs(attrsOf(viewportFadeGradientAttrs(innerWidth)))
          .children(strokeStops.map((s) => stop(s.offset, resolvedStroke, s.opacity)))
      : null,
    edgeStops
      ? [
          h.linearGradient
            .attr("id", edgeGradientId)
            .attrs(attrsOf(viewportFadeGradientAttrs(innerWidth)))
            .children(edgeStops.map((s) => stop(s.offset, "white", s.opacity))),
          h.mask
            .attr("id", edgeMaskId)
            .children(
              h.rect.attrs({
                fill: `url(#${edgeGradientId})`,
                height: String(innerHeight),
                width: String(innerWidth),
                x: "0",
                y: "0"
              })
            )
        ]
      : null
  )
}
