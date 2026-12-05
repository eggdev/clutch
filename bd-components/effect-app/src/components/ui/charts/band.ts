import { bandConfigFromProps } from "./band-config"
import {
  type BandFadeEdges,
  type BandFadeStop,
  bandFadeStops,
  computeBandSegments,
  resolveBandFadeSides
} from "./band-geometry"
import { chartCssVars, type AnyH, type ChartChild, yScaleFor } from "./chart-context"
import { keyed } from "./chart-keys"
import { attrsOf } from "./chart-motion"
import { type PatternPresetId, renderPatternPreset } from "./pattern-preset"
import { BandMount, bandPathsOf, bandSignatures, setLatestBand } from "./use-animated-band"
import type { CurveFactory } from "d3-shape"
import { curveNatural } from "./visx-shapes"
import { reducedMotion } from "@/lib/motion"
import { Mount } from "effect/ui"

export type { BandFadeEdges } from "./band-geometry"

export type BandFillType = "solid" | "gradient" | "pattern"

export interface BandStrokeProps {
  /** Default: Band `stroke` ?? `fill`. */
  stroke?: string
  /** Default: Band `strokeWidth`. */
  strokeWidth?: number
  /** Default: Band `strokeDasharray`. */
  strokeDasharray?: string
  /** Default: Band `strokeOpacity`. */
  strokeOpacity?: number
}

export interface BandProps {
  /** Data key for the band's upper edge. */
  upperKey: string
  /** Data key for the band's lower edge. */
  lowerKey: string
  /** Y-scale group id. Default: `"left"`. */
  yAxisId?: string
  /** Tooltip row label. Default: `"lowerKey – upperKey"` (or the key when both edges share one key). */
  label?: string
  /** Add a `low – high` row (and dots on both edges) to `ChartTooltip`. Default: true */
  showInTooltip?: boolean
  /** Curve function. Default: curveNatural (same as Line). */
  curve?: CurveFactory
  /** Band colour. Default: var(--chart-line-primary, var(--chart-1)) */
  fill?: string
  /** Default: `"solid"`. */
  fillType?: BandFillType
  /** Solid opacity, or gradient opacity at the upper edge. Default: 0.15 */
  fillOpacity?: number
  /** Gradient opacity at the lower edge. Default: 0 */
  gradientToOpacity?: number
  /** Pattern preset when `fillType` is `"pattern"`. Default: `"diagonal"`. */
  pattern?: PatternPresetId
  /** Default: `fill`. */
  patternColor?: string
  patternScale?: number
  patternStrokeWidth?: number
  /** Opacity applied to the pattern fill. Default: 1 */
  patternOpacity?: number
  /** Shared edge stroke colour. Default: `fill`. */
  stroke?: string
  /** Default: 1 */
  strokeWidth?: number
  /** Default: undefined (solid). */
  strokeDasharray?: string
  /** Default: 1 */
  strokeOpacity?: number
  /** `false` hides the top edge; an object overrides the shared stroke. */
  upperStroke?: BandStrokeProps | false
  /** `false` hides the bottom edge; an object overrides the shared stroke. */
  lowerStroke?: BandStrokeProps | false
  /**
   * Fade fill and strokes to transparent at the given sides. Horizontal fades
   * span the plot width; vertical fades span the band's own pixel extent.
   * Default: false
   */
  fadeEdges?: BandFadeEdges
  /** Fraction (0-0.5) of the width / height each fade covers. Default: 0.15 */
  fadeSize?: number
  className?: string
}

interface ResolvedBandStroke {
  stroke: string
  strokeWidth: number
  strokeDasharray?: string | undefined
  strokeOpacity: number
}

function resolveEdgeStroke(
  override: BandStrokeProps | false | undefined,
  base: ResolvedBandStroke
): ResolvedBandStroke | null {
  if (override === false) return null
  const resolved: ResolvedBandStroke = {
    stroke: override?.stroke ?? base.stroke,
    strokeWidth: override?.strokeWidth ?? base.strokeWidth,
    strokeDasharray: override?.strokeDasharray ?? base.strokeDasharray,
    strokeOpacity: override?.strokeOpacity ?? base.strokeOpacity
  }
  return resolved.strokeWidth > 0 ? resolved : null
}

const fadeMaskStops = (h: AnyH, stops: BandFadeStop[]) =>
  stops.map((stop, index) =>
    h.stop.attr("offset", String(stop.offset)).style({ stopColor: "white", stopOpacity: String(stop.opacity) }).key(`fade-stop-${index}`)
  )

/** Phases where series strokes are drawn (matches `Line`). */
const isBandVisiblePhase = (phase: string): boolean =>
  phase === "revealing" || phase === "ready" || phase === "exitingReady"

/**
 * A shaded band between two data keys (`upperKey` / `lowerKey`). Adds its keys
 * to the y-domain and, with `showInTooltip`, a `low - high` row to the tooltip.
 * It morphs with the lines on a data change (`use-animated-band.ts`).
 */
export function Band(props: BandProps): ChartChild {
  const {
    upperKey,
    lowerKey,
    yAxisId,
    curve = curveNatural,
    fill = chartCssVars.linePrimary,
    fillType = "solid",
    fillOpacity = 0.15,
    gradientToOpacity = 0,
    pattern = "diagonal",
    patternColor,
    patternScale,
    patternStrokeWidth,
    patternOpacity = 1,
    stroke,
    strokeWidth = 1,
    strokeDasharray,
    strokeOpacity = 1,
    upperStroke,
    lowerStroke,
    fadeEdges = false,
    fadeSize = 0.15,
    className
  } = props
  const band = bandConfigFromProps(props)
  return {
    kind: "Band",
    layer: "pre",
    ...(band ? { band } : {}),
    render: (h, ctx, index) => {
      const { renderData, xScale, innerWidth, innerHeight, xAccessor, chartPhase, yDomainTweenDuration } = ctx
      const yScale = yScaleFor(ctx, yAxisId)
      const id = `${ctx.id}:band:${index}`
      setLatestBand(id, {
        renderData,
        xAccessor,
        xScale: xScale as never,
        yScale: yScale as never,
        upperKey,
        lowerKey,
        curve
      })

      const segments = computeBandSegments(renderData, xAccessor, xScale as never, yScale as never, upperKey, lowerKey)
      const paths = bandPathsOf(segments, curve, false)
      if (!isBandVisiblePhase(chartPhase) || paths.area === "") return []

      const uniqueId = `${ctx.id}-${index}`.replace(/:/g, "")
      const gradientId = `chart-band-gradient-${uniqueId}`
      const patternId = `chart-band-fill-${uniqueId}`
      const hMaskId = `chart-band-fade-x-${uniqueId}`
      const vMaskId = `chart-band-fade-y-${uniqueId}`

      const usesPattern = fillType === "pattern" && pattern !== "none"
      const patternNode = usesPattern
        ? renderPatternPreset(h, pattern, patternId, {
            color: patternColor ?? fill,
            scale: patternScale,
            strokeWidth: patternStrokeWidth
          })
        : null

      const { extent } = paths
      const hasExtent = extent != null && extent.bottom - extent.top > 0
      const fadeSides = resolveBandFadeSides(fadeEdges)
      const fadeX = fadeSides.horizontal && innerWidth > 0
      const fadeY = fadeSides.vertical && hasExtent
      const usesGradient = fillType === "gradient" && hasExtent

      let areaFill = fill
      let areaOpacity = fillOpacity
      if (patternNode) {
        areaFill = `url(#${patternId})`
        areaOpacity = patternOpacity
      } else if (usesGradient) {
        areaFill = `url(#${gradientId})`
        areaOpacity = 1
      }

      const baseStroke: ResolvedBandStroke = {
        stroke: stroke ?? fill,
        strokeWidth,
        strokeDasharray,
        strokeOpacity
      }
      const upperEdge = resolveEdgeStroke(upperStroke, baseStroke)
      const lowerEdge = resolveEdgeStroke(lowerStroke, baseStroke)

      // Generous user-space mask region: series extend past the plot while an
      // `xDomain` viewport pans; the gradients pad their end stops beyond it.
      const maskRegion = {
        height: String(innerHeight * 3),
        maskUnits: "userSpaceOnUse",
        width: String(innerWidth * 3),
        x: String(-innerWidth),
        y: String(-innerHeight)
      }
      const maskRect = { height: maskRegion.height, width: maskRegion.width, x: maskRegion.x, y: maskRegion.y }

      const edgePath = (role: "upper" | "lower", edge: ResolvedBandStroke) =>
        h.path.attrs(
          attrsOf({
            "data-band-role": role,
            fill: "none",
            stroke: edge.stroke,
            "stroke-dasharray": edge.strokeDasharray,
            "stroke-linecap": "round",
            "stroke-opacity": edge.strokeOpacity,
            "stroke-width": edge.strokeWidth
          })
        )

      const content = [
        h.path.attrs({ "data-band-role": "area", fill: areaFill, "fill-opacity": String(areaOpacity) }).key("area"),
        lowerEdge ? edgePath("lower", lowerEdge).key("lower") : null,
        upperEdge ? edgePath("upper", upperEdge).key("upper") : null
      ]

      const sigs = bandSignatures(renderData, xAccessor, xScale, innerWidth, upperKey, lowerKey)
      const animateNow =
        !reducedMotion() && chartPhase === "ready" && yDomainTweenDuration > 0 && renderData.length > 0
      const mount = BandMount({
        id,
        sig: sigs.sig,
        dataSig: sigs.dataSig,
        target: JSON.stringify(paths),
        structure: [usesGradient, fadeX, fadeY, Boolean(lowerEdge), Boolean(upperEdge), usesPattern].join("|"),
        animate: animateNow,
        ms: yDomainTweenDuration
      }).pipe(Mount.map((m) => m as never))

      const slot = (name: string, value: unknown) => keyed(`band-${index}-${name}`, value)
      return slot(
        "group",
        h.g
          .attrs({ "aria-hidden": "true", class: className ?? "chart-band", "pointer-events": "none" })
          .onMount(mount)
          .children(
            h.defs.children(
              usesGradient
                ? h.linearGradient
                    .attrs({ "data-band-role": "gradient", gradientUnits: "userSpaceOnUse", id: gradientId, x1: "0", x2: "0" })
                    .children(
                      h.stop.attr("offset", "0").style({ stopColor: fill, stopOpacity: String(fillOpacity) }),
                      h.stop.attr("offset", "1").style({ stopColor: fill, stopOpacity: String(gradientToOpacity) })
                    )
                : null,
              patternNode ?? null,
              fadeX
                ? [
                    h.linearGradient
                      .attrs({ gradientUnits: "userSpaceOnUse", id: `${hMaskId}-gradient`, x1: "0", x2: String(innerWidth), y1: "0", y2: "0" })
                      .children(fadeMaskStops(h, bandFadeStops(fadeSides.left, fadeSides.right, fadeSize))),
                    h.mask
                      .attrs({ id: hMaskId, ...maskRegion })
                      .children(h.rect.attrs({ fill: `url(#${hMaskId}-gradient)`, ...maskRect }))
                  ]
                : null,
              fadeY
                ? [
                    h.linearGradient
                      .attrs({ "data-band-role": "vfade", gradientUnits: "userSpaceOnUse", id: `${vMaskId}-gradient`, x1: "0", x2: "0" })
                      .children(fadeMaskStops(h, bandFadeStops(fadeSides.top, fadeSides.bottom, fadeSize))),
                    h.mask
                      .attrs({ id: vMaskId, ...maskRegion })
                      .children(h.rect.attrs({ fill: `url(#${vMaskId}-gradient)`, ...maskRect }))
                  ]
                : null
            ),
            h.g
              .attrs(attrsOf({ mask: fadeX ? `url(#${hMaskId})` : undefined }))
              .children(h.g.attrs(attrsOf({ mask: fadeY ? `url(#${vMaskId})` : undefined })).children(content))
          )
      )
    }
  }
}

export default Band
