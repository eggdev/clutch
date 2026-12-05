import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Card — dark developer tool
// Real treatment: dark bg, 1px border, subtle depth shadow with slight edge glow

export interface CardOptions {
  readonly className?: string | undefined
}

const Card = <M>(h: Html.H<M>, options: CardOptions = {}) =>
  h.div.attr(
    "class",
    cn(
      "rounded-lg border border-border bg-card text-card-foreground",
      "shadow-[0_0.0625rem_0.1875rem_oklch(0_0_0/0.3),0_0_0_0.0625rem_oklch(1_0_0/0.03),inset_0_0.0625rem_0_oklch(1_0_0/0.04)]",
      options.className
    )
  )

const CardHeader = <M>(h: Html.H<M>, options: CardOptions = {}) =>
  h.div.attr("class", cn("flex flex-col space-y-1.5 p-6", options.className))

const CardTitle = <M>(h: Html.H<M>, options: CardOptions = {}) =>
  h.h3.attr("class", cn("text-2xl font-semibold leading-none tracking-tight", options.className))

const CardDescription = <M>(h: Html.H<M>, options: CardOptions = {}) =>
  h.p.attr("class", cn("text-sm text-muted-foreground", options.className))

const CardContent = <M>(h: Html.H<M>, options: CardOptions = {}) =>
  h.div.attr("class", cn("p-6 pt-0", options.className))

const CardFooter = <M>(h: Html.H<M>, options: CardOptions = {}) =>
  h.div.attr("class", cn("flex items-center p-6 pt-0", options.className))

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
