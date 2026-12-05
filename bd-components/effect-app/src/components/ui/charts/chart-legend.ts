import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import { intFmt } from "./chart-formatters"
import type { ChartLegendHover } from "./chart-legend-hover"
import {
  progressHiddenSpan,
  progressIndicatorStyle,
  progressPartAttrs,
  progressRootAttrs,
  progressState
} from "./legend/legend-progress"

export interface LegendItem {
  /** Display label */
  label: string
  /** Current value */
  value: number
  /** Maximum value (for progress bar calculation) */
  maxValue?: number
  /** Item color */
  color: string
}

export interface ChartLegendRenderItem {
  item: LegendItem
  index: number
  isHovered: boolean
  isFaded: boolean
  percentage: number
}

export interface ChartLegendProps {
  /** Legend items to display */
  items: LegendItem[]
  /** Currently hovered index (for highlight effect) */
  hoveredIndex?: number | null
  /**
   * The message to send when an item is hovered (`index`) or left (`null`).
   * The owner keeps the hovered index and passes it back as `hoveredIndex`
   * and, for a time-series chart, as `legendHoveredIndex`.
   */
  onHover?: (index: number | null) => unknown
  /**
   * The hover state of a `ChartLegendHoverProvider`: the legend reads
   * `hoveredIndex` from it and binds each item through it, so the owner keeps
   * nothing. Instead of `hoveredIndex` and `onHover`.
   */
  hover?: ChartLegendHover
  /** Show progress bars. Default: false */
  showProgress?: boolean
  /** Show color marker dot. Default: true */
  showMarker?: boolean
  /** Show numeric value column. Default: true */
  showValue?: boolean
  /** Show percentage value. Default: true when showProgress is true */
  showPercentage?: boolean
  /** Format function for displaying values. Default: toLocaleString() */
  formatValue?: (value: number) => string
  /** Title shown above the legend */
  title?: string
  className?: string
  titleClassName?: string
  itemClassName?: string
  labelClassName?: string
  valueClassName?: string
  /** Custom render function for legend items */
  renderItem?: (h: AnyH, props: ChartLegendRenderItem) => unknown
}

interface ItemClasses {
  showMarker: boolean
  showValue: boolean
  formatValue: (value: number) => string
  labelClassName: string
  valueClassName: string
}

/** Progress bar item (base-ui `Progress`: root, label, track, indicator; see `legend/legend-progress.ts`). */
function progressItem(h: AnyH, item: LegendItem, o: ItemClasses & { showPercentage: boolean; labelId: string }) {
  const state = progressState(item.value, item.maxValue ?? 0)
  return h.div
    .attrs({
      ...progressRootAttrs(state, o.labelId),
      class: "grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1"
    })
    .children(
      o.showMarker
        ? h.div.attr("class", "h-2.5 w-2.5 shrink-0 rounded-full").style({ backgroundColor: item.color })
        : null,
      h.span
        .attrs({ ...progressPartAttrs(state), class: cn("text-foreground", o.labelClassName), id: o.labelId, role: "presentation" })
        .children(item.label),
      o.showValue ? h.span.attr("class", cn("text-muted-foreground", o.valueClassName)).children(o.formatValue(item.value)) : null,
      h.div
        .attrs({ ...progressPartAttrs(state), class: "col-span-full h-1.5 overflow-hidden rounded-full bg-muted" })
        .children(
          h.div
            .attrs({ ...progressPartAttrs(state), class: "h-full rounded-full transition-all duration-500" })
            .style(progressIndicatorStyle(state, item.color))
        ),
      o.showPercentage
        ? h.span.attr("class", "col-start-3 text-muted-foreground text-xs tabular-nums").children(`${(item.maxValue ? (item.value / item.maxValue) * 100 : 0).toFixed(0)}%`)
        : null,
      progressHiddenSpan(h)
    )
}

/** Simple item without a progress bar. */
function simpleItem(h: AnyH, item: LegendItem, o: ItemClasses) {
  return h.div
    .attr("class", "flex items-center gap-3")
    .children(
      o.showMarker
        ? h.div.attr("class", "h-2.5 w-2.5 shrink-0 rounded-full").style({ backgroundColor: item.color })
        : null,
      h.span.attr("class", cn("flex-1 text-foreground", o.labelClassName)).children(item.label),
      o.showValue ? h.span.attr("class", cn("text-muted-foreground", o.valueClassName)).children(o.formatValue(item.value)) : null
    )
}

/**
 * Hover-only legend: `mouseenter` / `mouseleave` send `onHover(index)` /
 * `onHover(null)`. The owner's hovered index comes back as `hoveredIndex`.
 */
export function ChartLegend(h: AnyH, props: ChartLegendProps) {
  const {
    items,
    hover,
    onHover,
    showProgress = false,
    showMarker = true,
    showValue = true,
    showPercentage,
    formatValue = intFmt,
    title,
    className = "",
    titleClassName = "text-sm font-semibold",
    itemClassName = "",
    labelClassName = "text-sm font-medium",
    valueClassName = "text-sm tabular-nums",
    renderItem
  } = props
  const hoveredIndex = props.hoveredIndex ?? hover?.hoveredIndex ?? null
  const displayPercentage = showPercentage ?? showProgress
  const legendId = h.id("legend", title ?? "legend")

  return h.div.attr("class", cn("legend-container flex flex-col gap-2", className)).children(
    title ? h.h3.attr("class", cn("mb-1 text-foreground", titleClassName)).children(title) : null,
    items.map((item, i) => {
      const percentage = item.maxValue ? (item.value / item.maxValue) * 100 : 0
      const isHovered = hoveredIndex === i
      const isFaded = hoveredIndex !== null && hoveredIndex !== i
      const key = `legend-${item.label}-${item.value}`
      const wrap = (builder: any) => {
        let b = builder.key(key)
        if (hover) {
          b = hover.item(b, i)
        } else if (onHover) {
          b = b.on("pointerenter", onHover(i)).on("pointerleave", onHover(null))
        }
        return b
      }

      if (renderItem) {
        return wrap(
          h.div
            .attr("data-hovered", isHovered ? "" : undefined)
            .children(renderItem(h, { item, index: i, isHovered, isFaded, percentage }) as never)
        )
      }

      const classes: ItemClasses = { showMarker, showValue, formatValue, labelClassName, valueClassName }
      return wrap(
        h.div
          .attrs({
            class: cn(
              "cursor-pointer rounded-lg px-2 py-1.5 transition-all duration-fast ease-out",
              isHovered && "bg-muted",
              isFaded && "opacity-40",
              itemClassName
            )
          })
          .attr("data-hovered", isHovered ? "" : undefined)
          .children(
            showProgress && item.maxValue
              ? progressItem(h, item, { ...classes, showPercentage: displayPercentage, labelId: `${legendId}-label-${i}` })
              : simpleItem(h, item, classes)
          )
      )
    })
  )
}

export default ChartLegend
