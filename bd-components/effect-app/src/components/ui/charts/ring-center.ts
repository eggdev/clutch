import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import {
  chartCenterContainerClassName,
  chartCenterLabelClassName,
  chartCenterValueClassName
} from "./chart-center-typography"
import { ChartStatFlow, type ChartStatFlowFormat, defaultChartStatFlowFormat } from "./chart-stat-flow"
import type { RingChild, RingCtx } from "./ring-context"

export interface RingCenterProps {
  /** Label shown below the value. Default: "Total" when not hovering */
  defaultLabel?: string | undefined
  /** Format options for NumberFlow. Default: standard notation */
  formatOptions?: ChartStatFlowFormat | undefined
  /** Custom render function for complete control over center content (called while a ring is hovered) */
  children?:
    | ((
      h: AnyH,
      props: {
        value: number
        label: string
        isHovered: boolean
        data: { label: string; value: number; maxValue: number; color?: string | undefined }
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
 * RingCenter displays content in the center of the ring chart.
 *
 * It renders as pure HTML (not inside SVG foreignObject), stacked over the
 * rings by the parent's CSS grid, as in the original.
 */
export function RingCenter(options: RingCenterProps = {}): RingChild {
  return { kind: "RingCenter", layer: "center", render: (h, ctx: RingCtx) => ringCenter(h, ctx, options) }
}

function ringCenter(h: AnyH, ctx: RingCtx, options: RingCenterProps) {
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
  const { data, totalValue, baseInnerRadius, hoveredIndex } = ctx

  const hoveredData = hoveredIndex === null ? null : data[hoveredIndex]
  const displayValue = hoveredData ? hoveredData.value : totalValue
  const displayLabel = hoveredData ? hoveredData.label : defaultLabel

  // Center area size based on scaled baseInnerRadius, with some padding so text doesn't touch the inner ring
  const centerSize = baseInnerRadius * 2 - 16

  // If custom render function is provided, use it
  if (children && hoveredData) {
    return h.div
      .key("ring-center")
      .attr("class", cn(chartCenterContainerClassName, "flex items-center justify-center", className))
      .style({ width: `${centerSize}px`, height: `${centerSize}px` })
      .children(
        children(h, {
          value: displayValue,
          label: displayLabel,
          isHovered: hoveredIndex !== null,
          data: hoveredData
        }) as never
      )
  }

  // Default center content with NumberFlow animations
  return h.div
    .key("ring-center")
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

export default RingCenter
