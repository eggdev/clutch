import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import { intFmt } from "../chart-formatters"
import type { LegendItemContextValue } from "./legend-context"

export interface LegendValueOptions {
  /** Value class name. Default: "text-sm tabular-nums" */
  className?: string
  /** Show percentage alongside value. Default: false */
  showPercentage?: boolean
  /** Percentage class name. Default: "text-xs tabular-nums" */
  percentageClassName?: string
  formatValue?: (value: number) => string
  formatPercentage?: (percentage: number) => string
}

export function LegendValue(h: AnyH, ctx: LegendItemContextValue, options: LegendValueOptions = {}) {
  const {
    className = "text-sm tabular-nums",
    showPercentage = false,
    percentageClassName = "text-xs tabular-nums",
    formatValue = intFmt,
    formatPercentage = (p: number) => `${p.toFixed(0)}%`
  } = options
  const { item, percentage } = ctx
  return h.span
    .attr("class", cn("flex items-center gap-2 text-muted-foreground", className))
    .children(
      h.span.children(formatValue(item.value)),
      showPercentage && item.maxValue ? h.span.attr("class", percentageClassName).children(formatPercentage(percentage)) : null
    )
}
