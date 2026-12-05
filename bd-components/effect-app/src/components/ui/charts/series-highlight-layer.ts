import type { AnyH, ChartCtx } from "./chart-context"
import { HighlightSegment, type HighlightSegmentGlow } from "./highlight-segment"
import { useHighlightSegment } from "./use-highlight-segment"

export interface SeriesHighlightLayerOptions {
  /** Caller already gated `showHighlight && showLine`; this just routes through. */
  enabled: boolean
  height: number
  /** The base stroke's `d`. */
  d: string
  stroke: string
  strokeWidth: number
  /** Data points either side of the hovered point. Default: 1 */
  span?: number | undefined
  /** Soft-end fade (% of band width per side). Default: 0 (hard edges) */
  fadeLength?: number | undefined
  glow?: HighlightSegmentGlow | undefined
  /** See `HighlightSegmentOptions.morphPaths`. */
  morphPaths?: (() => { highlight: any; glow: any }) | undefined
  id: string
}

/** Self-contained hover-highlight band over a series stroke. */
export function SeriesHighlightLayer(h: AnyH, ctx: ChartCtx, options: SeriesHighlightLayerOptions) {
  const { bounds, anchorBounds } = useHighlightSegment(ctx, { enabled: options.enabled, span: options.span })
  const visible = options.enabled && bounds.isActive && ctx.isLoaded
  if (!visible) return null
  return HighlightSegment(h, {
    d: options.d,
    stroke: options.stroke,
    strokeWidth: options.strokeWidth,
    height: options.height,
    x: bounds.x,
    width: bounds.width,
    anchorX: anchorBounds.x,
    anchorWidth: anchorBounds.width,
    fadeLength: options.fadeLength,
    glow: options.glow,
    morphPaths: options.morphPaths,
    id: options.id
  })
}
