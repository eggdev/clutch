import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import {
  chartCenterContainerClassName,
  chartCenterLabelClassName,
  chartCenterValueClassName
} from "./chart-center-typography"
import { ChartStatFlow, type ChartStatFlowFormat, defaultChartStatFlowFormat } from "./chart-stat-flow"
import type { PieChild, PieCtx } from "./pie-context"

export interface PieCenterProps {
  /** Label shown below the value. Default: "Total" when not hovering */
  defaultLabel?: string | undefined
  /** Format options for NumberFlow. Default: standard notation */
  formatOptions?: ChartStatFlowFormat | undefined
  /**
   * Custom render function for complete control over center content.
   * Called both at rest and while a slice is hovered: at rest `value` is the
   * total, `label` is `defaultLabel`, `isHovered` is false and `data` has no
   * `color`/`fill`. Branch on `isHovered` to style the two states.
   */
  children?:
    | ((
      h: AnyH,
      props: {
        value: number
        label: string
        isHovered: boolean
        data: { label: string; value: number; color?: string | undefined; fill?: string | undefined }
      }
    ) => unknown)
    | undefined
  /** Additional class name for the container */
  className?: string | undefined
  /** Class name for the value text. Scales with center size via container queries. */
  valueClassName?: string | undefined
  /** Class name for the label text. Scales with center size via container queries. */
  labelClassName?: string | undefined
  /** Prefix to show before the number (e.g., "$") */
  prefix?: string | undefined
  /** Suffix to show after the number (e.g., "%") */
  suffix?: string | undefined
}

/**
 * PieCenter displays content in the center of a donut/pie chart.
 *
 * It renders as pure HTML (not inside SVG foreignObject), stacked over the
 * slices by the parent's CSS grid, as in the original.
 */
export function PieCenter(options: PieCenterProps = {}): PieChild {
  return { kind: "PieCenter", layer: "center", render: (h, ctx: PieCtx) => pieCenter(h, ctx, options) }
}

function pieCenter(h: AnyH, ctx: PieCtx, options: PieCenterProps) {
  const {
    defaultLabel = "Total",
    formatOptions = defaultChartStatFlowFormat,
    children,
    className = "",
    valueClassName = chartCenterValueClassName,
    labelClassName = chartCenterLabelClassName,
    prefix,
    suffix
  } = options
  const { data, totalValue, innerRadius, geometryScrubbing } = ctx

  const effectiveHoveredIndex = geometryScrubbing ? null : ctx.hoveredIndex
  const hoveredData = effectiveHoveredIndex === null ? null : data[effectiveHoveredIndex]
  const displayValue = hoveredData ? hoveredData.value : totalValue
  const displayLabel = hoveredData ? hoveredData.label : defaultLabel

  // Center area size based on inner radius, with some padding so text doesn't touch the inner edge
  const centerSize = innerRadius * 2 - 16

  // Don't render if there's no inner radius (solid pie, not donut)
  if (innerRadius <= 0) return null

  // If custom render function is provided, use it
  if (children) {
    return h.div
      .key("pie-center")
      .attr("class", cn(chartCenterContainerClassName, "flex items-center justify-center", className))
      .style({ width: `${centerSize}px`, height: `${centerSize}px` })
      .children(
        children(h, {
          value: displayValue,
          label: displayLabel,
          isHovered: Boolean(hoveredData),
          data: hoveredData ?? { label: defaultLabel, value: totalValue }
        }) as never
      )
  }

  // Default center content with NumberFlow animations
  return h.div
    .key("pie-center")
    .attr("class", cn(chartCenterContainerClassName, "flex flex-col items-center justify-center text-center", className))
    .style({ width: `${centerSize}px`, height: `${centerSize}px` })
    .children(
      ChartStatFlow(h, {
        key: `${ctx.id}-center`,
        formatOptions,
        label: displayLabel,
        labelClassName,
        prefix,
        suffix,
        value: displayValue,
        valueClassName
      }) as never
    )
}

export default PieCenter
