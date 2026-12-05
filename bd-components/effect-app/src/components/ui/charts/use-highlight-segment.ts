import type { ChartCtx, TooltipData } from "./chart-context"
import { computeSegmentBounds, INACTIVE_SEGMENT, type SegmentBounds } from "./highlight-segment-bounds"

export interface HighlightSegmentBoundsResult {
  /** Live band. */
  bounds: SegmentBounds
  /** The band at the start of this hover; the highlight renders it and springs to `bounds`. */
  anchorBounds: SegmentBounds
}

/**
 * Hover-highlight band for `line.ts` and `area.ts`. The React hook springs
 * `x` / `width` itself; the highlight element does that with `springTo`, so
 * this returns the target band and the band to render first.
 *
 * @param enabled false when there is no stroke to highlight.
 * @param span data points either side of the hovered point the band covers; defaults 1.
 */
export function useHighlightSegment(
  ctx: Pick<ChartCtx, "data" | "xScale" | "xAccessor" | "tooltipData" | "selection" | "anchor">,
  { enabled = true, span = 1 }: { enabled?: boolean; span?: number | undefined } = {}
): HighlightSegmentBoundsResult {
  if (!enabled) return { bounds: INACTIVE_SEGMENT, anchorBounds: INACTIVE_SEGMENT }
  const { data, xScale, xAccessor, tooltipData, selection, anchor } = ctx
  const bounds = computeSegmentBounds(data, xScale, xAccessor, tooltipData, selection, span)
  const anchorTooltip: Pick<TooltipData, "index"> | null = anchor ?? tooltipData
  const anchorBounds = selection?.active
    ? bounds
    : computeSegmentBounds(data, xScale, xAccessor, anchorTooltip, null, span)
  return { bounds, anchorBounds }
}
