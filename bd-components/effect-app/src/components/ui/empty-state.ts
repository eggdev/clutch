import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Empty State: centered content with icon, title, description, and optional action.

export interface EmptyStateOptions<M> {
  readonly icon?: View.Content<M, any> | undefined
  readonly title: string
  readonly description?: string | undefined
  readonly action?: View.Content<M, any> | undefined
  readonly className?: string | undefined
}

const EmptyState = <M>(h: Html.H<M>, options: EmptyStateOptions<M>) =>
  h.div
    .attr(
      "class",
      cn(
        "flex flex-col items-center justify-center gap-4 rounded-[1.25rem] border border-dashed border-border bg-secondary/30 p-10 text-center",
        options.className
      )
    )
    .children(
      options.icon
        ? h.div
            .attr(
              "class",
              "flex h-12 w-12 items-center justify-center rounded-[0.75rem] bg-background ring-1 ring-border shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)] text-muted-foreground"
            )
            .children(options.icon)
        : null,
      h.div
        .attr("class", "flex flex-col gap-1")
        .children(
          h.p.attr("class", "text-sm font-medium text-foreground").children(options.title),
          options.description ? h.p.attr("class", "text-sm text-muted-foreground").children(options.description) : null
        ),
      options.action ? h.div.children(options.action) : null
    )

export { EmptyState }
