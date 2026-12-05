import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import { ChartLegendHoverProvider, type ChartLegendHover } from "../chart-legend-hover"
import type { LegendItemContextValue, LegendItemData } from "./legend-context"

export interface LegendOptions {
  /** Legend items data */
  items: LegendItemData[]
  /**
   * Tells two uncontrolled legends in one view apart (unique across the page).
   * Default: the title and the item labels.
   */
  key?: string | undefined
  /**
   * Controlled hover state. Leave out (as the original does) for a legend that
   * keeps its own hovered item.
   */
  hoveredIndex?: number | null | undefined
  /** Controlled legend: the message to send when an item is hovered (`index`) or left (`null`). */
  onHoverChange?: ((index: number | null) => unknown) | undefined
  /** The hover state of a `ChartLegendHoverProvider`, instead of `hoveredIndex`. */
  hover?: ChartLegendHover | undefined
  title?: string | undefined
  titleClassName?: string | undefined
  className?: string | undefined
  /** Renders the parts of one item; called once per item (React's single cloned child). */
  item: (h: AnyH, ctx: LegendItemContextValue) => unknown
}

type Binding = Pick<LegendItemContextValue, "setHoveredIndex" | "bindHover">

function renderLegend(h: AnyH, options: LegendOptions, hoveredIndex: number | null, binding: Binding) {
  const { items, title, titleClassName = "text-sm font-semibold", className = "", item } = options
  return h.div.attr("class", cn("legend-container flex flex-col gap-2", className)).children(
    title ? h.h3.attr("class", cn("mb-1 text-foreground", titleClassName)).children(title) : null,
    items.map((data, index) => {
      const isHovered = hoveredIndex === index
      const isFaded = hoveredIndex !== null && hoveredIndex !== index
      const percentage = data.maxValue ? (data.value / data.maxValue) * 100 : 0
      const ctx: LegendItemContextValue = { item: data, index, isHovered, isFaded, percentage, ...binding }
      const built = item(h, ctx) as { key?: (key: string) => unknown }
      return (typeof built.key === "function" ? built.key(`legend-item-${data.label}`) : built) as never
    })
  )
}

/**
 * A legend whose item layout is composed from `LegendItem`, `LegendMarker`,
 * `LegendLabel`, `LegendValue` and `LegendProgress`.
 *
 * Hover is controlled (`hoveredIndex` + `onHoverChange`), taken from a
 * `ChartLegendHoverProvider` (`hover`), or, with neither, kept by the legend
 * itself like the original's uncontrolled `Legend`.
 */
export function Legend(h: AnyH, options: LegendOptions) {
  const { hover, hoveredIndex, onHoverChange } = options
  if (hover) return renderLegend(h, options, hover.hoveredIndex, { bindHover: hover.item })
  if (hoveredIndex !== undefined) return renderLegend(h, options, hoveredIndex, { setHoveredIndex: onHoverChange })
  return ChartLegendHoverProvider(h, {
    key: options.key ?? `legend-${options.title ?? ""}-${options.items.map((item) => item.label).join("|")}`,
    view: (state) => renderLegend(h, options, state.hoveredIndex, { bindHover: state.item })
  })
}
