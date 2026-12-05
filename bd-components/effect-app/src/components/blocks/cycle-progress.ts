import type { Html } from "effect/ui/html"

import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

// Cycle Progress: the cycle's name and percent, a progress bar, and the days
// left and issues done underneath.

export interface CycleProgressOptions {
  readonly name?: string | undefined
  readonly daysLeft?: number | undefined
  readonly done?: number | undefined
  readonly total?: number | undefined
  readonly className?: string | undefined
}

export const CycleProgress = <M>(h: Html.H<M>, options: CycleProgressOptions = {}) => {
  const name = options.name ?? "Cycle 24"
  const daysLeft = options.daysLeft ?? 3
  const done = options.done ?? 24
  const total = options.total ?? 35
  const percent = total === 0 ? 0 : Math.floor((done / total) * 100)
  return h.div.attr("class", cn("flex flex-col gap-2", options.className)).children(
    h.div.attr("class", "flex items-baseline justify-between").children(
      h.span.attr("class", "text-xs font-medium text-foreground").children(name),
      h.span.attr("class", "text-xs tabular-nums text-muted-foreground").children(`${percent}%`)
    ),
    Progress(h, { value: percent, className: "h-1.5" }).attr("aria-label", `${name} progress`),
    h.p
      .attr("class", "text-xs text-muted-foreground")
      .children(`${daysLeft} ${daysLeft === 1 ? "day" : "days"} remaining · ${done}/${total} issues`)
  )
}
