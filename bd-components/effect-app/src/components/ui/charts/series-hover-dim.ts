import { motionEl } from "@/lib/motion"
import type { AnyH, ChartCtx } from "./chart-context"

export interface SeriesHoverDimOptions {
  /** Skip the dim entirely. */
  enabled?: boolean
  /** Opacity to fade to while the chart is being hovered. */
  dimOpacity?: number
  /** Tween duration in seconds. */
  durationSec?: number
  /** Series index for multi-series legend hover dimming. */
  seriesIndex?: number | undefined
}

/**
 * Wraps stable series visuals with a hover-driven opacity animation
 * (`SeriesHoverDim`): the chart being hovered, or a legend item for another
 * series, dims the group.
 */
export function SeriesHoverDim(h: AnyH, ctx: ChartCtx, options: SeriesHoverDimOptions, children: unknown) {
  const { enabled = true, dimOpacity = 0.5, durationSec = 0.4, seriesIndex } = options
  const isChartHovering = ctx.tooltipData !== null || ctx.selection?.active === true
  const legendHoveredIndex = ctx.legendHoveredIndex
  const isLegendDimmed = legendHoveredIndex !== null && seriesIndex !== undefined && legendHoveredIndex !== seriesIndex
  const opacity = enabled && (isChartHovering || isLegendDimmed) ? dimOpacity : 1
  return motionEl((h.g as any).attrs({ opacity: "1" }), {
    initial: { opacity: 1 },
    animate: { opacity },
    transition: { duration: durationSec, ease: "easeInOut" }
  }).children(children as any)
}
