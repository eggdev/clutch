import type { Html } from "effect/ui/html"

import { withAttrs } from "@/components/ui/_input-internal"
import { Icon, Search, X } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Search Input: input with a search icon and an optional clear button. The
// value is the caller's (controlled): `onInput` reports each edit, and
// `onClear` the clear click. The input's own attributes come in `attrs`,
// since the returned builder is the wrapper.

export interface SearchInputOptions<M> {
  readonly value?: string | undefined
  readonly onInput?: ((value: string) => M | undefined) | undefined
  readonly onClear?: (() => M | undefined) | undefined
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  readonly className?: string | undefined
}

const SearchInput = <M>(h: Html.H<M>, options: SearchInputOptions<M> = {}) => {
  const { value, onInput, onClear, attrs, className } = options
  const showClear = onClear !== undefined && value !== undefined && value !== ""
  let input = h.input.attr(
    "class",
    cn(
      "flex h-10 w-full rounded-[0.625rem] border border-border bg-background pl-9 pr-3 py-2 text-sm",
      "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
      "placeholder:text-muted-foreground",
      "transition duration-base ease-out",
      "hover:border-foreground/30",
      "focus-visible:outline-none focus-visible:border-foreground focus-visible:shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
      "disabled:cursor-not-allowed disabled:bg-secondary disabled:opacity-70",
      showClear ? "pr-9" : "",
      className
    )
  )
  if (value !== undefined) input = input.value(value)
  input = input.on("input", ({ value: next }) => onInput?.(next))
  return h.div.attr("class", "relative").children(
    Icon(h, Search, { className: "absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" }),
    withAttrs(input, attrs),
    showClear
      ? h.button
          .attr("type", "button")
          .attr(
            "class",
            "absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
          )
          .on("click", () => onClear())
          .children(Icon(h, X, { className: "h-4 w-4" }), h.span.attr("class", "sr-only").children("Clear search"))
      : null
  )
}

export { SearchInput }
