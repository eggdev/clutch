import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Spinner: circular loading indicator
// Sizes: sm (16px), md (20px), lg (24px), xl (32px)

const sizeClasses = {
  sm: "h-4 w-4 border-2",
  md: "h-5 w-5 border-2",
  lg: "h-6 w-6 border-2",
  xl: "h-8 w-8 border-[0.1875rem]"
} as const

export interface SpinnerOptions {
  readonly size?: keyof typeof sizeClasses | undefined
  readonly className?: string | undefined
}

const Spinner = <M>(h: Html.H<M>, options: SpinnerOptions = {}) =>
  h.div
    .attr("role", "status")
    .attr(
      "class",
      cn(
        "animate-spin rounded-full border-border border-t-foreground",
        sizeClasses[options.size ?? "md"],
        options.className
      )
    )
    .children(h.span.attr("class", "sr-only").children("Loading..."))

export { Spinner }
