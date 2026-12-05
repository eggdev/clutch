import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Textarea: returns the `<textarea>` builder. The caller chains attributes
// (`placeholder`, `rows`, `disabled`, `value`, handlers) on the result.

export interface TextareaOptions {
  readonly className?: string | undefined
}

const Textarea = <M>(h: Html.H<M>, options: TextareaOptions = {}) =>
  h.textarea.attr(
    "class",
    cn(
      "flex min-h-[5rem] w-full rounded-md bg-secondary px-3 py-2 text-sm text-foreground",
      "border border-border",
      "shadow-[inset_0_0.0625rem_0.125rem_oklch(0_0_0/0.2)]",
      "placeholder:text-muted-foreground",
      "transition-[border-color,box-shadow] duration-fast ease-out",
      "hover:border-border/80",
      "focus-visible:outline-none focus-visible:border-primary/60",
      "focus-visible:shadow-[inset_0_0.0625rem_0.125rem_oklch(0_0_0/0.1),0_0_0_0.1875rem_color-mix(in_oklch,var(--primary)_30%,transparent)]",
      "disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-muted",
      options.className
    )
  )

export { Textarea }
