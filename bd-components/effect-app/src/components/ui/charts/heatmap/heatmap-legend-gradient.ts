import { motionEl } from "@/lib/motion"
import type { AnyH } from "../chart-context"
import type { HeatmapLevelStyles } from "./heatmap-colors"
import type { HeatmapInteraction } from "./heatmap-context"
import { buildHeatmapLegendGradient, resolveHeatmapHoverStyle } from "./heatmap-utils"

const HEATMAP_INACTIVE_TRANSITION = {
  duration: 0.22,
  ease: [0.4, 0, 0.2, 1] as const
}

export interface HeatmapLegendGradientProps {
  levels: readonly number[]
  levelStyles: HeatmapLevelStyles
  cellSize: number
  gap: number
  cornerRadius: number
  gradientSpan: number
  highlightedLevel: number | null
  isDimming: boolean
  inactiveOpacity: number
  inactiveScale: number
  activeScale: number
  isInteractive: boolean
  interaction: HeatmapInteraction | undefined
}

export function HeatmapLegendGradient(h: AnyH, props: HeatmapLegendGradientProps) {
  const {
    levels,
    levelStyles,
    cellSize,
    gap,
    cornerRadius,
    gradientSpan,
    highlightedLevel,
    isDimming,
    inactiveOpacity,
    inactiveScale,
    activeScale,
    isInteractive,
    interaction
  } = props
  const barWidth = gradientSpan * cellSize + (gradientSpan - 1) * gap
  const barHeight = cellSize
  const pillRadius = Math.min(cornerRadius, barHeight / 2)
  const segmentWidth = barWidth / levels.length
  const gradient = buildHeatmapLegendGradient(levelStyles)

  return h.div
    .attr("class", "relative shrink-0")
    .style({ width: `${barWidth}px`, height: `${barHeight}px` })
    .children(
      motionEl(
        h.div
          .attrs({ "aria-hidden": "true", class: "absolute inset-0" })
          .style({ borderRadius: `${pillRadius}px`, background: gradient })
          .key("gradient"),
        {
          initial: { opacity: 1, scale: 1 },
          animate: { opacity: isDimming && highlightedLevel === null ? inactiveOpacity : 1, scale: 1 },
          transition: HEATMAP_INACTIVE_TRANSITION
        }
      ),
      levels.map((level, index) => {
        const isHighlighted = highlightedLevel === level
        const isDimmed = isDimming && !isHighlighted
        const hoverStyle = resolveHeatmapHoverStyle(isHighlighted, isDimmed, {
          inactiveOpacity,
          inactiveScale,
          activeScale
        })

        const span = h.span
          .attr("class", "absolute top-0 block")
          .style({
            left: `${index * segmentWidth}px`,
            width: `${segmentWidth}px`,
            height: `${barHeight}px`,
            ...(isInteractive ? { cursor: "pointer" } : {}),
            transformOrigin: "center center"
          })
          .key(`level-${level}`)
        return motionEl(interaction && isInteractive ? interaction.legend(span, level) : span, {
          initial: { opacity: 1, scale: 1 },
          animate: { opacity: hoverStyle.opacity, scale: hoverStyle.scale },
          transition: HEATMAP_INACTIVE_TRANSITION
        })
      })
    )
}
