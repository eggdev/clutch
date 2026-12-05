import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import type { LegendItemContextValue } from "./legend-context"

export interface LegendItemOptions {
  className?: string
  children: unknown
}

export function LegendItem(h: AnyH, ctx: LegendItemContextValue, { className = "", children }: LegendItemOptions) {
  const { index, isHovered, setHoveredIndex, bindHover } = ctx
  const item = h.div
    .attr("class", cn("cursor-pointer rounded-lg px-2 py-1.5 transition-all duration-fast ease-out", isHovered && "bg-muted", className))
    .attr("data-hovered", isHovered ? "" : undefined)
    .children(children as never)
  if (bindHover) return bindHover(item, index)
  return setHoveredIndex ? item.on("pointerenter", setHoveredIndex(index) as never).on("pointerleave", setHoveredIndex(null) as never) : item
}
