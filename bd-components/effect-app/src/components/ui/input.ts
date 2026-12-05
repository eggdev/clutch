import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Input: returns the `<input>` builder. The caller chains `type`,
// `placeholder`, `value`, `disabled` and handlers on the result.

export interface InputOptions {
  readonly className?: string | undefined
  readonly size?: "default" | "sm" | undefined
}

const Input = <M>(h: Html.H<M>, options: InputOptions = {}) =>
  h.input.attr(
    "class",
    cn(
      "flex w-full rounded-md bg-secondary px-3 py-2 text-sm text-foreground",
      options.size === "sm" ? "h-8" : "h-9",
      "border border-border",
      "shadow-[inset_0_0.0625rem_0.125rem_oklch(0_0_0/0.2)]",
      "placeholder:text-muted-foreground",
      "transition-[border-color,box-shadow] duration-fast ease-out",
      "hover:border-border/80",
      "focus-visible:outline-none focus-visible:border-primary/60",
      "focus-visible:shadow-[inset_0_0.0625rem_0.125rem_oklch(0_0_0/0.1),0_0_0_0.1875rem_color-mix(in_oklch,var(--primary)_30%,transparent)]",
      "file:border-0 file:bg-transparent file:text-sm file:font-medium",
      "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted",
      options.className
    )
  )

export { Input }
