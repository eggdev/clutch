import type { Html } from "effect/ui/html"
import type { View } from "effect/ui"

import { cn } from "@/lib/utils"

/** Any element builder: the `element` target. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyBuilder = { readonly attr: (name: string, value: string | undefined) => any }

// Item: settings row / menu item / list item.
// Left: icon/avatar slot + text (title + subtitle). Right: optional action.
// `element` replaces the root `<div>` (the original's `as`), such as
// `h.a.attr("href", "/x")`. `content` is the original's `children`: it sits
// under the subtitle, inside the text column.

export interface ItemOptions<M, B extends AnyBuilder = AnyBuilder> {
  readonly leading?: View.Input<M, unknown> | undefined
  readonly trailing?: View.Input<M, unknown> | undefined
  readonly title: string
  readonly subtitle?: string | undefined
  readonly disabled?: boolean | undefined
  readonly interactive?: boolean | undefined
  readonly element?: B | undefined
  readonly content?: View.Input<M, unknown> | undefined
  readonly className?: string | undefined
}

type ItemDiv<M> = ReturnType<Html.H<M>["div"]["attr"]>

const Item = <M, B extends AnyBuilder = ItemDiv<M>>(h: Html.H<M>, options: ItemOptions<M, B>): B => {
  const { leading, trailing, title, subtitle, disabled, interactive = true, element, content, className } = options
  const root: any = element ?? h.div
  return root
    .attr(
      "class",
      cn(
        "group flex w-full items-center gap-3 px-4 py-3",
        "text-left",
        interactive && [
          "cursor-pointer rounded-[0.625rem]",
          "transition-colors duration-fast",
          "hover:bg-secondary/60",
          "focus-visible:outline-none focus-visible:bg-secondary/80",
          "active:bg-secondary",
        ],
        disabled && "pointer-events-none opacity-50",
        className
      )
    )
    .children(
      leading === undefined
        ? null
        : h.div
            .attr(
              "class",
              cn(
                "flex h-9 w-9 shrink-0 items-center justify-center",
                "rounded-[0.625rem] bg-secondary text-muted-foreground",
                "[&>svg]:h-4 [&>svg]:w-4"
              )
            )
            .children(leading),
      h.div.attr("class", "flex flex-1 flex-col gap-0.5 min-w-0").children(
        h.span.attr("class", "text-sm font-medium text-foreground leading-snug truncate").children(title),
        subtitle === undefined
          ? null
          : h.span.attr("class", "text-xs text-muted-foreground leading-snug truncate").children(subtitle),
        content ?? null
      ),
      trailing === undefined
        ? null
        : h.div
            .attr("class", "flex shrink-0 items-center gap-2 text-muted-foreground [&>svg]:h-4 [&>svg]:w-4")
            .children(trailing)
    ) as B
}

// Item list container for grouped items.
export interface ItemListOptions {
  readonly divided?: boolean | undefined
  readonly className?: string | undefined
}

const ItemList = <M>(h: Html.H<M>, options: ItemListOptions = {}) =>
  h.div.attr(
    "class",
    cn(
      "flex flex-col",
      options.divided === true && [
        "[&>*:not(:last-child)]:border-b",
        "[&>*:not(:last-child)]:border-border",
      ],
      options.className
    )
  )

export { Item, ItemList }
