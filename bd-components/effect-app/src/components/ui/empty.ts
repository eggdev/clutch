import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Empty: centered icon area (dashed border), title, description, optional action.
// Light theme: bg-secondary/30, dashed border-border, rounded icon box with shadow.

export interface EmptyOptions<M> {
  readonly icon?: View.Content<M, any> | undefined
  readonly title: string
  readonly description?: string | undefined
  readonly action?: View.Content<M, any> | undefined
  readonly className?: string | undefined
}

const Empty = <M>(h: Html.H<M>, options: EmptyOptions<M>) =>
  h.div
    .attr(
      "class",
      cn(
        "flex flex-col items-center justify-center gap-5 rounded-[1.25rem]",
        "border border-dashed border-border",
        "bg-secondary/30 p-12 text-center",
        options.className
      )
    )
    .children(
      options.icon
        ? h.div
            .attr(
              "class",
              cn(
                "flex h-14 w-14 items-center justify-center",
                "rounded-[0.75rem] border border-border bg-background",
                "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
                "text-muted-foreground"
              )
            )
            .children(
              h.span
                .attr("class", "flex h-6 w-6 items-center justify-center [&>svg]:h-6 [&>svg]:w-6")
                .children(options.icon)
            )
        : null,
      h.div
        .attr("class", "flex flex-col gap-1.5 max-w-xs")
        .children(
          h.p.attr("class", "text-sm font-semibold text-foreground leading-snug").children(options.title),
          options.description
            ? h.p.attr("class", "text-sm text-muted-foreground leading-relaxed").children(options.description)
            : null
        ),
      options.action ? h.div.attr("class", "flex items-center gap-2").children(options.action) : null
    )

export { Empty }
