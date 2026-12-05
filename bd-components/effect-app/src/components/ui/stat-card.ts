import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"

import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

// Stat Card: displays a metric with label, value, and optional change indicator.

export interface StatCardChange {
  readonly value: string | number
  readonly trend: "up" | "down" | "neutral"
}

export interface StatCardOptions<M> {
  readonly label: string
  readonly value: string | number
  readonly change?: StatCardChange | undefined
  readonly icon?: View.Content<M, any> | undefined
  readonly description?: string | undefined
  readonly className?: string | undefined
}

const StatCard = <M>(h: Html.H<M>, options: StatCardOptions<M>) => {
  const { label, value, change, icon, description } = options
  return Card(h, { className: cn("", options.className) }).children(
    CardContent(h, { className: "p-5" }).children(
      h.div
        .attr("class", "flex items-start justify-between")
        .children(
          h.div
            .attr("class", "flex flex-col gap-1")
            .children(
              h.span.attr("class", "text-sm text-muted-foreground").children(label),
              h.span.attr("class", "text-2xl font-semibold tracking-tight text-foreground").children(`${value}`)
            ),
          icon
            ? h.div
                .attr("class", "flex h-9 w-9 items-center justify-center rounded-[0.625rem] bg-secondary text-muted-foreground")
                .children(icon)
            : null
        ),
      change || description
        ? h.div
            .attr("class", "mt-3 flex items-center gap-2")
            .children(
              change
                ? h.span
                    .attr(
                      "class",
                      cn(
                        "inline-flex items-center rounded-full px-1.5 py-0.5 text-xs font-medium",
                        change.trend === "up" && "bg-emerald-500/10 text-emerald-700",
                        change.trend === "down" && "bg-destructive/10 text-destructive",
                        change.trend === "neutral" && "bg-secondary text-muted-foreground"
                      )
                    )
                    .children(`${change.value}`)
                : null,
              description ? h.span.attr("class", "text-xs text-muted-foreground").children(description) : null
            )
        : null
    )
  )
}

export { StatCard }
