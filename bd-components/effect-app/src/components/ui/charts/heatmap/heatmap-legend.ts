import { motionEl } from "@/lib/motion"
import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import { defaultHeatmapColorScale, type HeatmapLevelStyles } from "./heatmap-colors"
import type { HeatmapInteraction } from "./heatmap-context"
import { HeatmapLegendGradient } from "./heatmap-legend-gradient"
import { HeatmapLegendSwatch } from "./heatmap-legend-swatch"
import {
  getHeatmapContributionLevel,
  isHeatmapHoverEffectEnabled,
  resolveHeatmapHoverStyle
} from "./heatmap-utils"

export const HEATMAP_LEGEND_LEVELS = [0, 1, 2, 3, 4] as const

const HEATMAP_INACTIVE_OPACITY = 0.3
/** Smooth tween for inactive opacity + scale on hover. */
const HEATMAP_INACTIVE_TRANSITION = {
  duration: 0.22,
  ease: [0.4, 0, 0.2, 1] as const
}

export type HeatmapLegendVariant = "swatches" | "gradient"

export interface HeatmapLegendProps {
  /** Side label before the swatches. Default: "Less" */
  lessLabel?: string | undefined
  /** Side label after the swatches. Default: "More" */
  moreLabel?: string | undefined
  /** Swatch size in pixels. Default: 11 */
  cellSize?: number | undefined
  /** Gap between swatches. Default: 2 */
  gap?: number | undefined
  /** Corner radius for swatches. Default: 2 */
  cornerRadius?: number | undefined
  /** Horizontal alignment within the legend cell. Default: "end" */
  align?: "start" | "center" | "end" | undefined
  /** Legend layout: discrete swatches or a continuous gradient bar. Default: `"swatches"` */
  variant?: HeatmapLegendVariant | undefined
  /** Gradient bar width in swatch units when `variant="gradient"`. Default: 5 */
  gradientSpan?: number | undefined
  /** Font size in pixels for side labels. */
  fontSize?: number | undefined
  /** Additional class name for less/more labels. */
  labelClassName?: string | undefined
  /** Shared level styles for cells and legend swatches. */
  levelStyles?: HeatmapLevelStyles | undefined
  /** Override the default color scale (used when `levelStyles` is omitted). */
  colorScale?: ((count: number | null | undefined) => string) | undefined
  /** Opacity for inactive swatches while interacting. Default: 0.3 */
  inactiveOpacity?: number | undefined
  /** Scale for inactive swatches while interacting. Default: 1 */
  inactiveScale?: number | undefined
  /** Scale for the highlighted swatch while interacting. Default: 1 */
  activeScale?: number | undefined
  /** The hover state shared with the chart (from `HeatmapInteractionProvider`). Without it the legend is static. */
  interaction?: HeatmapInteraction | undefined
  /** Sync dimming with chart hover. Default: true when `interaction` is set */
  interactive?: boolean | undefined
  className?: string | undefined
}

export function HeatmapLegend(h: AnyH, props: HeatmapLegendProps = {}) {
  const {
    lessLabel = "Less",
    moreLabel = "More",
    cellSize = 11,
    gap = 2,
    cornerRadius = 2,
    align = "end",
    variant = "swatches",
    gradientSpan = 5,
    fontSize,
    labelClassName,
    levelStyles: levelStylesProp,
    colorScale = defaultHeatmapColorScale,
    inactiveOpacity = HEATMAP_INACTIVE_OPACITY,
    inactiveScale = 1,
    activeScale = 1,
    interaction,
    interactive,
    className
  } = props
  const isInteractive = interactive ?? interaction != null
  const levelStyles =
    levelStylesProp ??
    (HEATMAP_LEGEND_LEVELS.map((level) => ({
      color: colorScale(level),
      fillMode: "solid" as const,
      pattern: "none" as const
    })) as unknown as HeatmapLevelStyles)

  const hoveredLegendLevel = interaction?.hoveredLegendLevel ?? null
  const tooltipData = interaction?.tooltipData ?? null

  const highlightedLevel =
    hoveredLegendLevel ?? (tooltipData ? getHeatmapContributionLevel(tooltipData.count) : null)
  const hoverParams = { inactiveOpacity, inactiveScale, activeScale }
  const inactiveEnabled = isHeatmapHoverEffectEnabled(hoverParams)
  const isDimming = isInteractive && highlightedLevel !== null && inactiveEnabled

  return h.div
    .attr(
      "class",
      cn(
        "flex w-full items-center gap-1.5 text-muted-foreground text-xs",
        align === "start" && "justify-start",
        align === "center" && "justify-center",
        align === "end" && "justify-end",
        className
      )
    )
    .style(fontSize == null ? {} : { fontSize: `${fontSize}px` })
    .children(
      h.span.attr("class", labelClassName ?? "").key("less").children(lessLabel),
      variant === "gradient"
        ? HeatmapLegendGradient(h, {
            activeScale,
            cellSize,
            cornerRadius,
            gap,
            gradientSpan,
            highlightedLevel,
            inactiveOpacity,
            inactiveScale,
            isDimming,
            isInteractive,
            levelStyles,
            levels: HEATMAP_LEGEND_LEVELS,
            interaction
          })
        : h.div
            .attr("class", "flex items-center")
            .style({ gap: `${gap}px` })
            .key("swatches")
            .children(
              HEATMAP_LEGEND_LEVELS.map((level) => {
                const isHighlighted = highlightedLevel === level
                const isDimmed = isDimming && !isHighlighted
                const hoverStyle = resolveHeatmapHoverStyle(isHighlighted, isDimmed, hoverParams)
                const style = levelStyles[level]

                const span = h.span
                  .attrs({ "aria-hidden": "true", class: "block shrink-0 leading-none" })
                  .style(isInteractive ? { cursor: "pointer" } : {})
                  .key(`level-${level}`)
                return motionEl(interaction && isInteractive ? interaction.legend(span, level) : span, {
                  initial: { opacity: 1, scale: 1 },
                  animate: { opacity: hoverStyle.opacity, scale: hoverStyle.scale },
                  transition: HEATMAP_INACTIVE_TRANSITION
                }).children(HeatmapLegendSwatch(h, { cellSize, cornerRadius, level, style: style as never }))
              })
            ),
      h.span.attr("class", labelClassName ?? "").key("more").children(moreLabel)
    )
}

export default HeatmapLegend
