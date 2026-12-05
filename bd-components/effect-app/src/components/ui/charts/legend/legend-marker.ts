import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import type { LegendItemContextValue } from "./legend-context"

export function LegendMarker(h: AnyH, ctx: LegendItemContextValue, { className = "h-2.5 w-2.5" }: { className?: string } = {}) {
  return h.div.attr("class", cn("shrink-0 rounded-full", className)).style({ backgroundColor: ctx.item.color })
}
