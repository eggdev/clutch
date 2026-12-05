import { View } from "effect/ui"
import type { Html } from "effect/ui/html"

import { Presence, presence } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { layoutMotion } from "./_motion-layout"

// TabsSubtle: tab navigation with a smooth pill that slides between the
// selected tab. Ported from fluid-functionalism (mickadesign), simplified
// to drop proximity-hover/shape-context — uses motion's layoutId for the
// active pill and a CSS hover state for the hover highlight.
//
// Usage:
//   TabsSubtle(h, {
//     key: "views",
//     value: model.tab,
//     onValueChange: (value) => Message.Selected({ value }),
//     view: (t) => [
//       t.item({ value: "a", label: "First" }),
//       t.item({ value: "b", label: "Second" })
//     ]
//   })
//   TabsSubtlePanel(h, { key: "views", value: "a", activeValue: model.tab, view: () => "…" })

type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type ButtonEl<M> = ReturnType<Html.H<M>["button"]["attr"]>

export interface TabsSubtleItemOptions {
  readonly value: string
  /** The tab's text. */
  readonly label: unknown
  /** `icon`: content drawn before the label, in a `shrink-0` span. */
  readonly icon?: unknown
  readonly className?: string | undefined
}

export interface TabsSubtleParts<M> {
  /** `<TabsSubtleItem>`: a `role="tab"` button. */
  readonly item: (options: TabsSubtleItemOptions) => ButtonEl<M>
}

export interface TabsSubtleOptions<M, C> {
  /** Tells two tab lists in one view apart. */
  readonly key?: string | undefined
  readonly value: string
  /** The message a click sends, as `onValueChange(value)` does in React. */
  readonly onValueChange: (value: string) => M
  readonly className?: string | undefined
  readonly view: (tabs: TabsSubtleParts<M>) => C
}

const PILL_TRANSITION = { type: "spring" as const, duration: 0.4, bounce: 0.15 }

/** `<TabsSubtle>`: the `role="tablist"` row. */
const TabsSubtle = <M, C>(h: Html.H<M>, options: TabsSubtleOptions<M, C>): Div<M> => {
  const layoutId = h.id("tabs-subtle", options.key)
  const parts: TabsSubtleParts<M> = {
    item: ({ value, label, icon, className }) => {
      const isSelected = options.value === value
      return h.button
        .attr("type", "button")
        .attr("role", "tab")
        .attr("aria-selected", isSelected ? "true" : "false")
        .attr("tabindex", isSelected ? "0" : "-1")
        .on("click", options.onValueChange(value))
        .attr(
          "class",
          cn(
            "relative z-10 inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-[0.8125rem]",
            "text-muted-foreground transition-colors duration-fast",
            "hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isSelected && "text-foreground",
            className
          )
        )
        .children(
          isSelected
            ? h.span
              .attr("class", "absolute inset-0 -z-10 rounded-md bg-accent")
              .onMount(layoutMotion({ layoutId, layoutTransition: PILL_TRANSITION }))
            : null,
          icon ? h.span.attr("class", "shrink-0").children(icon as any) : null,
          h.span.attr("class", cn("font-medium")).children(label as any)
        ) as any
    }
  }
  return h.div
    .attr("role", "tablist")
    .attr("class", cn("relative inline-flex items-center gap-0.5 select-none", options.className))
    .children(options.view(parts) as any) as any
}

export interface TabsSubtlePanelOptions<C> {
  /** Tells two sets of panels in one view apart; unique across the page with `value`. */
  readonly key: string
  readonly value: string
  readonly activeValue: string
  readonly className?: string | undefined
  /** The panel's content, drawn while it is shown or leaving. */
  readonly view: () => C
}

/**
 * `<TabsSubtlePanel>`: shown while `value` is the active value. Each panel
 * has its own `AnimatePresence`, so the old panel fades out as the new one
 * fades in. A panel present on the first render does not animate in.
 */
const TabsSubtlePanel = <M, C>(h: Html.H<M>, options: TabsSubtlePanelOptions<C>): any =>
  Presence(h as any, {
    key: `tabs-subtle-panel-${options.key}-${options.value}`,
    props: presence({
      present: options.value === options.activeValue,
      initial: { opacity: 0, y: 4 },
      animate: { opacity: 1, y: 0 },
      exit: { opacity: 0, y: -4 },
      transition: { duration: 0.16, ease: [0.4, 0, 0.2, 1] },
      initialOnMount: false
    }),
    view: (p: any) =>
      p
        .element(h.div.attr("role", "tabpanel").attr("class", cn("outline-none", options.className)))
        ?.children(options.view() as any) ?? View.text("")
  } as any)

export { TabsSubtle, TabsSubtlePanel }
