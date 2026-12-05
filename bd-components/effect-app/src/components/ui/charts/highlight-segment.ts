import { motionEl } from "@/lib/motion"
import type { AnyH } from "./chart-context"
import { DEFAULT_CHART_CONFIG, type SpringConfig } from "./chart-config-context"
import { springTo } from "./chart-motion"

// Hover-highlight overlay: re-strokes the base path `d`, clipped to a vertical
// band whose x/width spring to track the hovered point, so only the segment
// around the dot shows brighter. See `highlight-segment-bounds.ts` for the
// band-extent caveat.

/** Soft glow behind the highlight segment: a blurred copy of its stroke. */
export interface HighlightSegmentGlow {
  /** `url(#...)` reference to an `feGaussianBlur` filter. */
  filter: string
  opacity: number
  strokeWidth: number
}

export interface HighlightSegmentOptions {
  /** The base stroke's `d`, re-used verbatim. */
  d: string
  stroke: string
  strokeWidth: number
  /** Plot height: the clip band spans it fully. */
  height: number
  /** Live band target (px). */
  x: number
  width: number
  /** The band at the start of this hover. */
  anchorX: number
  anchorWidth: number
  /** Soft ends: fade the segment in / out over this percentage (0-50) of the band width. Default: 0 */
  fadeLength?: number | undefined
  glow?: HighlightSegmentGlow | undefined
  /**
   * The strokes' `<path>` builders when the base stroke morphs on data changes
   * (`animatedSeriesPath`): their mounts own `d`, so the highlight follows the
   * base path's frames. Omit to use `d`.
   */
  morphPaths?: (() => { highlight: any; glow: any }) | undefined
  springConfig?: SpringConfig
  /** Unique id prefix. */
  id: string
}

/** `HighlightSegment`: render it only while the highlight is visible (hovering, loaded). */
export function HighlightSegment(h: AnyH, options: HighlightSegmentOptions) {
  const {
    d,
    stroke,
    strokeWidth,
    height,
    x,
    width,
    anchorX,
    anchorWidth,
    fadeLength = 0,
    glow,
    morphPaths: morphPathsOf,
    springConfig = DEFAULT_CHART_CONFIG.highlightSpring,
    id
  } = options
  const bandId = id
  const morphPaths = morphPathsOf?.()
  const fadeId = `${bandId}-fade`
  const fade = Math.min(50, Math.max(0, fadeLength))
  const soft = fade > 0
  // Bleed by the widest stroke so a stroke at the min/max value keeps its
  // full width (and the glow isn't cropped vertically).
  const bleed = Math.max(strokeWidth, glow ? glow.strokeWidth * 2 : 0)
  const band = h.rect
    .attrs({
      ...(soft ? { fill: `url(#${fadeId})` } : {}),
      height: String(height + bleed * 2),
      width: String(anchorWidth),
      x: String(anchorX),
      y: String(-bleed)
    })
    .onMount(
      springTo({
        tracks: [
          { kind: "attr", name: "x", target: x, ...springConfig },
          { kind: "attr", name: "width", target: width, ...springConfig }
        ]
      })
    )

  return [
    h.defs.children(
      soft
        ? [
            h.linearGradient.attrs({ id: fadeId, x1: "0", x2: "1", y1: "0", y2: "0" }).children(
              h.stop.attrs({ offset: "0", "stop-color": "white", "stop-opacity": "0" }),
              h.stop.attrs({ offset: String(fade / 100), "stop-color": "white", "stop-opacity": "1" }),
              h.stop.attrs({ offset: String(1 - fade / 100), "stop-color": "white", "stop-opacity": "1" }),
              h.stop.attrs({ offset: "1", "stop-color": "white", "stop-opacity": "0" })
            ),
            // userSpaceOnUse region: a near-flat path has a thin bbox, so the
            // default objectBoundingBox region would crop the stroke.
            h.mask
              .attrs({ height: "300%", id: bandId, maskUnits: "userSpaceOnUse", width: "300%", x: "-100%", y: "-100%" })
              .children(band)
          ]
        : h.clipPath.attr("id", bandId).children(band)
    ),
    motionEl(
      // motion reads an SVG element's current opacity from its attribute, so the
      // first paint carries the attribute as well as the style.
      h.g.attrs({ ...(soft ? { mask: `url(#${bandId})` } : { "clip-path": `url(#${bandId})` }), opacity: "0" }),
      { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.4, ease: "easeInOut" } }
    ).children(
      glow
        ? (morphPaths ? morphPaths.glow : h.path.attr("d", d)).attrs({
            fill: "none",
            filter: glow.filter,
            stroke,
            "stroke-linecap": "round",
            "stroke-opacity": String(glow.opacity),
            "stroke-width": String(glow.strokeWidth)
          })
        : null,
      (morphPaths ? morphPaths.highlight : h.path.attr("d", d)).attrs({
        fill: "none",
        stroke,
        "stroke-linecap": "round",
        "stroke-width": String(strokeWidth)
      })
    )
  ]
}
