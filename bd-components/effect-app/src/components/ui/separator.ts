import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Separator: Radix Separator. A decorative divider is `role="none"`; a
// semantic one is `role="separator"`, with `aria-orientation` when vertical.

export interface SeparatorOptions {
  readonly orientation?: "horizontal" | "vertical" | undefined
  readonly decorative?: boolean | undefined
  readonly className?: string | undefined
}

const Separator = <M>(h: Html.H<M>, options: SeparatorOptions = {}) => {
  const orientation = options.orientation ?? "horizontal"
  const decorative = options.decorative ?? true
  return h.div
    .attr("data-orientation", orientation)
    .attr("role", decorative ? "none" : "separator")
    .attr("aria-orientation", !decorative && orientation === "vertical" ? "vertical" : undefined)
    .attr(
      "class",
      cn(
        "shrink-0 bg-border",
        orientation === "horizontal" ? "h-[0.0625rem] w-full" : "h-full w-[0.0625rem]",
        options.className
      )
    )
}

export { Separator }
