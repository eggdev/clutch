import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Kbd: keyboard shortcut display

export interface KbdOptions {
  readonly className?: string | undefined
}

const Kbd = <M>(h: Html.H<M>, options: KbdOptions = {}) =>
  h.kbd.attr(
    "class",
    cn(
      "inline-flex items-center justify-center rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-xs font-medium text-muted-foreground shadow-[0_0.0625rem_0_0_oklch(0_0_0/0.08)]",
      options.className
    )
  )

export { Kbd }
