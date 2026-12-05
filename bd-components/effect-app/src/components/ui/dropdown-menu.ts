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

// DropdownMenu: Radix's dropdown menu as this system's `dropdown-menu.tsx`
// draws it. A menu is declared with its nodes (the items, groups and
// submenus) because the kit's menu needs every item up front.
//
// While the menu is closed nothing renders under the trigger; the content
// stays mounted only through its exit spring.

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
  name: "dropdown-menu",
  spring: true,
  sideOffset: 4,
  content: cn(
    "z-50 min-w-[8rem] overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground",
    "shadow-[0_0.25rem_0.375rem_-0.0625rem_oklch(0_0_0/0.4),0_0.5rem_1.5rem_-0.25rem_oklch(0_0_0/0.5),0_0_0_0.0625rem_oklch(1_0_0/0.04)]",
    "data-[state=closed]:pointer-events-none"
  ),
  subContent:
    "origin-(--radix-dropdown-menu-content-transform-origin) z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
  item:
    "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  checkbox:
    "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  radio:
    "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  label: "px-2 py-1.5 text-sm font-semibold",
  separator: "-mx-1 my-1 h-px bg-muted",
  subTrigger:
    "flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent data-[state=open]:bg-accent",
  check: (h) => iconoir(h, "m5 13l4 4L19 7", "h-4 w-4"),
  radioDot: (h) => h.span.attr("class", "h-2 w-2 rounded-full bg-current"),
  chevron: (h) => iconoir(h, "m9 6l6 6l-6 6", "ml-auto h-4 w-4")
}

export interface DropdownMenuOptions<M> extends MenuContentOptions {
  /** Tells two menus in one view apart. */
  readonly key?: string | undefined
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly modal?: boolean | undefined
  /**
   * `<DropdownMenuTrigger asChild>`: the element builder with its children,
   * such as `Button(h, { variant: "outline" }).children("Open")`.
   */
  readonly trigger: unknown
  /** `<DropdownMenuContent className sideOffset align ...>` and what is inside it. */
  readonly nodes: ReadonlyArray<MenuNode>
}

/**
 * `<DropdownMenu>`: the trigger and the content.
 *
 * ```ts
 * DropdownMenu(h, {
 *   key: "account",
 *   trigger: Button(h, { variant: "outline" }).children("Open"),
 *   className: "w-56",
 *   nodes: [
 *     DropdownMenuLabel({}, "My Account"),
 *     DropdownMenuSeparator(),
 *     DropdownMenuItem({ value: "profile", onSelect: () => Message.Picked() }, "Profile")
 *   ]
 * })
 * ```
 */
const DropdownMenu = <M>(h: Html.H<M>, options: DropdownMenuOptions<M>) => {
  const { key, open, defaultOpen, onOpenChange, modal, trigger, nodes, ...content } = options
  return renderMenu(h, {
    key,
    open,
    defaultOpen,
    onOpenChange,
    modal,
    content,
    nodes,
    trigger,
    triggerKind: "button",
    theme
  })
}

/** `<DropdownMenuShortcut>`. */
const DropdownMenuShortcut = <M>(h: Html.H<M>, options: { readonly className?: string | undefined } = {}) =>
  h.span.attr("class", cn("ml-auto text-xs tracking-widest opacity-60", options.className))

export {
  checkboxItem as DropdownMenuCheckboxItem,
  DropdownMenu,
  group as DropdownMenuGroup,
  item as DropdownMenuItem,
  label as DropdownMenuLabel,
  radioGroup as DropdownMenuRadioGroup,
  radioItem as DropdownMenuRadioItem,
  separator as DropdownMenuSeparator,
  DropdownMenuShortcut,
  sub as DropdownMenuSub
}
