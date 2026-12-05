import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Section Header: page/section title with optional subtitle and action.

const sizeClasses = {
  sm: { title: "text-lg font-semibold", desc: "text-sm" },
  md: { title: "text-xl font-semibold", desc: "text-sm" },
  lg: { title: "text-2xl font-bold tracking-tight", desc: "text-base" }
} as const

export interface SectionHeaderOptions<M> {
  readonly title: string
  readonly description?: string | undefined
  readonly action?: View.Content<M, any> | undefined
  readonly size?: keyof typeof sizeClasses | undefined
  readonly className?: string | undefined
}

const SectionHeader = <M>(h: Html.H<M>, options: SectionHeaderOptions<M>) => {
  const sizes = sizeClasses[options.size ?? "md"]
  return h.div
    .attr("class", cn("flex items-start justify-between gap-4", options.className))
    .children(
      h.div
        .attr("class", "flex flex-col gap-1")
        .children(
          h.h2.attr("class", cn(sizes.title, "text-foreground")).children(options.title),
          options.description
            ? h.p.attr("class", cn(sizes.desc, "text-muted-foreground")).children(options.description)
            : null
        ),
      options.action ? h.div.attr("class", "shrink-0").children(options.action) : null
    )
}

export { SectionHeader }
