import type { Html } from "effect/ui/html"

import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

// Project Overview: in progress, in review and completed counts, each with a
// colored marker. A `Card` holds the list.

export interface ProjectCount {
  readonly id: string
  readonly label: string
  readonly count: number
  readonly className: string
}

export const defaultCounts: ReadonlyArray<ProjectCount> = [
  { id: "in-progress", label: "In Progress", count: 8, className: "bg-violet-400" },
  { id: "in-review", label: "In Review", count: 3, className: "bg-blue-400" },
  { id: "completed", label: "Completed", count: 24, className: "bg-emerald-400" }
]

export interface ProjectOverviewOptions {
  readonly counts?: ReadonlyArray<ProjectCount> | undefined
  readonly className?: string | undefined
}

export const ProjectOverview = <M>(h: Html.H<M>, options: ProjectOverviewOptions = {}) =>
  Card(h, { className: cn("border-0 bg-transparent shadow-none", options.className) }).children(
    CardContent(h, { className: "p-0" }).children(
      h.dl.attr("class", "flex flex-col gap-1").children(
        ...(options.counts ?? defaultCounts).map((c) =>
          h.div.key(c.id).attr("class", "flex items-center justify-between py-[5px]").children(
            h.dt.attr("class", "flex items-center gap-2 text-xs text-muted-foreground").children(
              h.span.attr("class", cn("size-2 rounded-[2px]", c.className)).attr("aria-hidden", "true"),
              c.label
            ),
            h.dd.attr("class", "text-xs font-bold tabular-nums text-foreground").children(String(c.count))
          )
        )
      )
    )
  )
