import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import type { ChartLegendHover } from "./chart-legend-hover"
import { Legend, LegendItem, LegendLabel, LegendMarker } from "./legend/index"
import { PROFIT_LOSS_NEGATIVE_COLOR, PROFIT_LOSS_POSITIVE_COLOR } from "./profit-loss-line"

export const PROFIT_LOSS_LEGEND_ITEMS = [
  { label: "Profit", value: 0, color: PROFIT_LOSS_POSITIVE_COLOR },
  { label: "Loss", value: 0, color: PROFIT_LOSS_NEGATIVE_COLOR }
] as const

export interface ProfitLossLegendProps {
  /** Tells two legends in one view apart. */
  key?: string | undefined
  /** Controlled hover state (the original's default is `null`: no hover). */
  hoveredIndex?: number | null | undefined
  /** Message to send when an item is hovered (`index`) or left (`null`). */
  onHoverChange?: ((index: number | null) => unknown) | undefined
  /** The hover state of a `ProfitLossLegendHoverProvider`, instead of `hoveredIndex`. */
  hover?: ChartLegendHover | undefined
  align?: "start" | "center" | "end"
  className?: string
}

const LEGEND_ALIGN_CLASSES: Record<NonNullable<ProfitLossLegendProps["align"]>, string> = {
  start: "justify-start",
  center: "justify-center",
  end: "justify-end"
}

export function ProfitLossLegend(h: AnyH, props: ProfitLossLegendProps = {}) {
  const { hover, hoveredIndex = null, onHoverChange, align = "start", className } = props
  return h.div.attr("class", cn("flex w-full shrink-0 px-1 py-2", LEGEND_ALIGN_CLASSES[align], className)).children(
    Legend(h, {
      className: "flex-row flex-wrap gap-4",
      items: [...PROFIT_LOSS_LEGEND_ITEMS],
      ...(hover ? { hover } : { hoveredIndex, onHoverChange }),
      item: (hh, ctx) =>
        LegendItem(hh, ctx, {
          className: "flex items-center gap-2",
          children: [LegendMarker(hh, ctx, { className: "h-2.5 w-2.5" }), LegendLabel(hh, ctx, { className: "text-xs" })]
        })
    })
  )
}
