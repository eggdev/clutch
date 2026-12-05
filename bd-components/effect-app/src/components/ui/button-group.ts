import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// ButtonGroup: groups buttons, removes inner rounded edges where they meet.
// Outer buttons keep rounded-[0.625rem]; adjacent borders collapse.

export interface ButtonGroupOptions {
  readonly orientation?: "horizontal" | "vertical" | undefined
  readonly attached?: boolean | undefined
  readonly className?: string | undefined
}

const ButtonGroup = <M>(h: Html.H<M>, options: ButtonGroupOptions = {}) => {
  const isHorizontal = (options.orientation ?? "horizontal") === "horizontal"
  const attached = options.attached ?? true
  return h.div.attr("role", "group").attr(
    "class",
    cn(
      "inline-flex",
      isHorizontal ? "flex-row" : "flex-col",
      attached && [
        // For attached groups, clip children and merge borders
        "rounded-[0.625rem]",
        "*:rounded-none",
        // First child
        isHorizontal
          ? "[&>*:first-child]:rounded-l-[0.625rem] [&>*:last-child]:rounded-r-[0.625rem]"
          : "[&>*:first-child]:rounded-t-[0.625rem] [&>*:last-child]:rounded-b-[0.625rem]",
        // Collapse adjacent borders
        isHorizontal ? "[&>*:not(:first-child)]:-ml-px" : "[&>*:not(:first-child)]:-mt-px",
        // Stacking context so focused button appears on top
        "*:relative [&>*:focus-visible]:z-10 [&>*:hover]:z-10"
      ],
      !attached && [isHorizontal ? "gap-2" : "gap-2 flex-col"],
      options.className
    )
  )
}

export interface ButtonGroupItemOptions {
  readonly className?: string | undefined
}

/** A `contents` wrapper: passes its children through to the group's layout. */
const ButtonGroupItem = <M>(h: Html.H<M>, options: ButtonGroupItemOptions = {}) =>
  h.div.attr("class", cn("contents", options.className))

export { ButtonGroup, ButtonGroupItem }
