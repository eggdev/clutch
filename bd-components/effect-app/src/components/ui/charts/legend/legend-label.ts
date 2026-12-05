import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import type { LegendItemContextValue } from "./legend-context"

export function LegendLabel(h: AnyH, ctx: LegendItemContextValue, { className = "text-sm font-medium" }: { className?: string } = {}) {
  return h.span.attr("class", cn("text-foreground", className)).children(ctx.item.label)
}
