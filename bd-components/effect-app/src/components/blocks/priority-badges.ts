import type { Html } from "effect/ui/html"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

// Priority Badges: urgent, high, medium and low as small outlined tags. The
// badge is a `Badge` from the design system; only the colors are set here.

export type Priority = "urgent" | "high" | "medium" | "low"

const priorities: ReadonlyArray<{ readonly id: Priority; readonly label: string; readonly className: string }> = [
  { id: "urgent", label: "Urgent", className: "border-red-500/40 bg-red-500/10 text-red-400" },
  { id: "high", label: "High", className: "border-orange-500/40 bg-orange-500/10 text-orange-400" },
  { id: "medium", label: "Medium", className: "border-yellow-500/40 bg-yellow-500/10 text-yellow-400" },
  { id: "low", label: "Low", className: "border-border bg-secondary text-muted-foreground" }
]

export interface PriorityBadgeOptions {
  readonly priority: Priority
  readonly className?: string | undefined
}

/** One priority tag. */
export const PriorityBadge = <M>(h: Html.H<M>, options: PriorityBadgeOptions) => {
  const entry = priorities.find((p) => p.id === options.priority)!
  return Badge(h, {
    variant: "outline",
    className: cn("h-[22px] rounded-md px-2.5 text-[11px] font-normal", entry.className, options.className)
  })
    .attr("data-priority", entry.id)
    .children(entry.label)
}

export interface PriorityBadgesOptions {
  readonly className?: string | undefined
}

/** The four priorities in a row. */
export const PriorityBadges = <M>(h: Html.H<M>, options: PriorityBadgesOptions = {}) =>
  h.ul
    .attr("class", cn("flex flex-wrap items-center justify-center gap-2", options.className))
    .attr("aria-label", "Priorities")
    .children(...priorities.map((p) => h.li.key(p.id).children(PriorityBadge(h, { priority: p.id }))))
