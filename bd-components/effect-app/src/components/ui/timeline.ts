import type { Html } from "effect/ui/html"
import type { View } from "effect/ui"

import { cn } from "@/lib/utils"

// Timeline: vertical list of events with connector lines.

export type TimelineVariant = "default" | "success" | "warning" | "destructive"

export interface TimelineItem<M> {
  readonly title: string
  readonly description?: string | undefined
  readonly date?: string | undefined
  readonly icon?: View.Input<M, unknown> | undefined
  readonly variant?: TimelineVariant | undefined
}

export interface TimelineOptions<M> {
  readonly items: ReadonlyArray<TimelineItem<M>>
  readonly className?: string | undefined
}

const variantDotClass = {
  default: "bg-border",
  success: "bg-emerald-500",
  warning: "bg-orange-500",
  destructive: "bg-destructive",
}

const Timeline = <M>(h: Html.H<M>, options: TimelineOptions<M>) =>
  h.div.attr("class", cn("flex flex-col", options.className)).children(
    options.items.map((item, index) => {
      const isLast = index === options.items.length - 1
      const variant = item.variant ?? "default"
      return h.div
        .key(String(index))
        .attr("class", "flex gap-3")
        .children(
          // Left column: dot + line
          h.div.attr("class", "flex flex-col items-center").children(
            h.div
              .attr(
                "class",
                cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-2 ring-background",
                  item.icon !== undefined ? "bg-secondary" : variantDotClass[variant]
                )
              )
              .children(
                item.icon !== undefined
                  ? h.span.attr("class", "text-muted-foreground [&>svg]:h-3.5 [&>svg]:w-3.5").children(item.icon)
                  : null
              ),
            isLast ? null : h.div.attr("class", "mt-1 h-full w-px bg-border")
          ),
          // Right column: content
          h.div.attr("class", cn("pb-6", isLast && "pb-0")).children(
            h.div.attr("class", "flex items-baseline gap-2").children(
              h.p.attr("class", "text-sm font-medium text-foreground").children(item.title),
              item.date === undefined
                ? null
                : h.span.attr("class", "text-xs text-muted-foreground").children(item.date)
            ),
            item.description === undefined
              ? null
              : h.p.attr("class", "mt-1 text-sm text-muted-foreground").children(item.description)
          )
        )
    })
  )

export { Timeline }
