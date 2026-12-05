import { resolveTooltipBoxMotion, type SpringConfig } from "../chart-config-context"
import { TooltipBox } from "../tooltip/tooltip-box"
import { TooltipHeader } from "../tooltip/tooltip-content"
import { TOOLTIP_HIDE_DELAY_MS } from "../tooltip/use-delayed-tooltip-data"
import type { HeatmapChild } from "./heatmap-context"
import {
  formatHeatmapContributionLabel,
  formatHeatmapTooltipDate,
  formatHeatmapTooltipWeekday
} from "./heatmap-utils"

export interface HeatmapTooltipProps {
  /** Custom contribution line (bottom section). Default: `N contribution(s)`. */
  formatLabel?: ((count: number, date: Date) => string) | undefined
  /** Custom class name */
  className?: string | undefined
  /** Inline styles for the tooltip panel (background, blur, etc.). */
  panelStyle?: Record<string, string> | undefined
  /**
   * Tooltip panel background color (CSS variable or color value).
   * Default: `var(--chart-tooltip-background, var(--popover))`.
   */
  backgroundColor?: string | undefined
  /**
   * Delay before showing the tooltip on first hover (ms).
   * Moving between cells updates immediately once visible.
   */
  showDelay?: number | undefined
  /**
   * Grace period before hiding when the pointer leaves a cell (ms).
   * Helps avoid flicker when moving quickly between adjacent cells.
   */
  hideDelay?: number | undefined
  /** When true, the tooltip appears and disappears instantly with no motion. */
  instant?: boolean | undefined
  /**
   * Spring damping for the panel following the hovered cell (same scale as
   * `ChartTooltip`). `0` disables the follow spring. Default: `20`.
   */
  damping?: number | undefined
  /** Per-chart override for the panel follow spring (wins over `damping`). */
  springConfig?: SpringConfig | undefined
}

/** The tooltip box that follows the hovered cell. */
export function HeatmapTooltip(props: HeatmapTooltipProps = {}): HeatmapChild {
  const {
    formatLabel = formatHeatmapContributionLabel,
    className = "",
    panelStyle,
    backgroundColor,
    showDelay = 0,
    hideDelay = TOOLTIP_HIDE_DELAY_MS,
    instant = false,
    damping,
    springConfig
  } = props

  return {
    kind: "HeatmapTooltip",
    tooltip: { showDelay, hideDelay },
    overlay: (h, ctx) => {
      // The box stays mounted through its fade-out, with the data it last showed.
      if (!ctx.boxMounted) return null
      const shown = ctx.tooltipDisplay ?? ctx.tooltipLast
      if (!shown) return null

      // Same follow spring as `ChartTooltip`'s panel.
      let boxMotion: { animate: boolean; springConfig: SpringConfig | undefined }
      if (springConfig) boxMotion = { animate: true, springConfig }
      else if (damping === undefined) boxMotion = { animate: true, springConfig: undefined }
      else boxMotion = resolveTooltipBoxMotion(damping)

      const anchor = instant || !ctx.boxAnchor ? { x: shown.x, y: shown.y } : ctx.boxAnchor

      return TooltipBox(h, {
        anchorX: anchor.x,
        anchorY: anchor.y,
        animate: !instant && boxMotion.animate,
        backgroundColor,
        children: [
          TooltipHeader(h).key("header").children(
            formatHeatmapTooltipDate(shown.date),
            h.div
              .attr("class", "mt-0.5 font-normal text-muted-foreground text-xs")
              .children(formatHeatmapTooltipWeekday(shown.date))
          ),
          h.div
            .attr("class", "px-3.5 py-3 text-left text-popover-foreground text-sm")
            .key("body")
            .children(formatLabel(shown.count, shown.date))
        ],
        className,
        containerHeight: ctx.height,
        containerWidth: ctx.width,
        entrance: !instant,
        exit: !instant,
        flip: ctx.boxFlip,
        panelStyle,
        springConfig: boxMotion.springConfig,
        visible: ctx.tooltipDisplay !== null,
        x: shown.x,
        y: shown.y
      })
    }
  }
}

export default HeatmapTooltip
