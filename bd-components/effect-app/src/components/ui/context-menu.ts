import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import {
  checkboxItem,
  group,
  item,
  label,
  type MenuContentOptions,
  type MenuNode,
  type MenuTheme,
  radioGroup,
  radioItem,
  renderMenu,
  separator,
  sub
} from "./_menu"

// ContextMenu: Radix's context menu as this system's `context-menu.tsx` draws
// it. The trigger is an area; the content opens at the pointer, to its right
// and aligned to its top, and animates with the CSS `animate-in/out` classes.

const iconoir = <M>(h: Html.H<M>, d: string, className: string) =>
  (h.svg as any)
    .attrs({ xmlns: "http://www.w3.org/2000/svg", width: "1em", height: "1em", viewBox: "0 0 24 24", "aria-hidden": "true", class: className })
    .children(
      h.path.attrs({
        fill: "none",
        stroke: "currentColor",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "stroke-width": "1.5",
        d
      })
    )

const theme: MenuTheme = {
  name: "context-menu",
  sideOffset: 2,
  align: "start",
  content:
    "origin-(--radix-context-menu-content-transform-origin) z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md animate-in fade-in-80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
  subContent:
    "origin-(--radix-context-menu-content-transform-origin) z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
  item:
    "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  checkbox:
    "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  radio:
    "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  label: "px-2 py-1.5 text-sm font-semibold text-foreground",
  separator: "-mx-1 my-1 h-px bg-border",
  subTrigger:
    "flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground",
  check: (h) => iconoir(h, "m5 13l4 4L19 7", "h-4 w-4"),
  radioDot: (h) => h.span.attr("class", "h-2 w-2 rounded-full bg-current"),
  chevron: (h) => iconoir(h, "m9 6l6 6l-6 6", "ml-auto h-4 w-4")
}

export interface ContextMenuOptions<M> extends MenuContentOptions {
  /** Tells two menus in one view apart. */
  readonly key?: string | undefined
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly modal?: boolean | undefined
  readonly disabled?: boolean | undefined
  /**
   * `<ContextMenuTrigger>`: the area, as an element builder with its
   * children, such as `h.div.attr("class", "...").children("Right click here")`.
   */
  readonly trigger: unknown
  /** `<ContextMenuContent className>` and what is inside it. */
  readonly nodes: ReadonlyArray<MenuNode>
}

/**
 * `<ContextMenu>`: the trigger area and the content.
 *
 * ```ts
 * ContextMenu(h, {
 *   trigger: h.div.attr("class", "flex h-36 w-72 items-center justify-center rounded-md border border-dashed text-sm")
 *     .children("Right click here"),
 *   className: "w-64",
 *   nodes: [ContextMenuItem({ value: "back" }, "Back", ContextMenuShortcut(h, {}).children("⌘["))]
 * })
 * ```
 */
const ContextMenu = <M>(h: Html.H<M>, options: ContextMenuOptions<M>) => {
  const { key, open, defaultOpen, onOpenChange, modal, disabled, trigger, nodes, ...content } = options
  return renderMenu(h, {
    key,
    open,
    defaultOpen,
    onOpenChange,
    modal,
    disabled,
    content: { side: "right", alignOffset: 0, ...content },
    nodes,
    // Radix's trigger is a plain span: not in the tab order, no focus ring.
    trigger: (trigger as any).attr("tabindex", "-1").class("outline-none"),
    triggerKind: "context",
    theme
  })
}

/** `<ContextMenuShortcut>`. */
const ContextMenuShortcut = <M>(h: Html.H<M>, options: { readonly className?: string | undefined } = {}) =>
  h.span.attr("class", cn("ml-auto text-xs tracking-widest text-muted-foreground", options.className))

export {
  checkboxItem as ContextMenuCheckboxItem,
  ContextMenu,
  group as ContextMenuGroup,
  item as ContextMenuItem,
  label as ContextMenuLabel,
  radioGroup as ContextMenuRadioGroup,
  radioItem as ContextMenuRadioItem,
  separator as ContextMenuSeparator,
  ContextMenuShortcut,
  sub as ContextMenuSub
}
