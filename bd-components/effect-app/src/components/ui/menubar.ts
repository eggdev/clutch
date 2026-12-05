import type { Html } from "effect/ui/html"
import { Menubar as KitMenubar } from "effect/ui/kit"

import { Check, ChevronRight, Circle, Icon } from "@/lib/icons"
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

// Menubar: Radix's menubar as this system's `menubar.tsx` draws it. The kit's
// `Menubar` is the root (the arrow keys, hover switching); each menu is a kit
// `Menu` drawn inside it, with its trigger as one of the bar's items. The
// menus are not modal, and they close at once, with no exit animation.

const theme: MenuTheme = {
  name: "menubar",
  sideOffset: 8,
  align: "start",
  alignOffset: -4,
  content:
    "origin-(--radix-menubar-content-transform-origin) z-50 min-w-[12rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
  subContent:
    "origin-(--radix-menubar-content-transform-origin) z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
  item:
    "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  checkbox:
    "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  radio:
    "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  label: "px-2 py-1.5 text-sm font-semibold",
  separator: "-mx-1 my-1 h-px bg-muted",
  subTrigger:
    "flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground",
  check: (h) => Icon(h, Check, { className: "h-4 w-4" }),
  radioDot: (h) => Icon(h, Circle, { className: "h-2 w-2 fill-current" }),
  chevron: (h) => Icon(h, ChevronRight, { className: "ml-auto h-4 w-4" })
}

const rootClass = "flex h-10 items-center gap-1 rounded-md border bg-background p-1"
const triggerClass =
  "flex cursor-default select-none items-center rounded-sm px-3 py-1.5 text-sm font-medium outline-none focus:bg-accent focus:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"

/** One `<MenubarMenu>`: its trigger and its content. */
export interface MenubarMenuSpec extends MenuContentOptions {
  readonly kind: "menubarMenu"
  /** Tells the menus of one bar apart. */
  readonly value: string
  /** `<MenubarTrigger className>`. */
  readonly triggerClassName?: string | undefined
  /** What the trigger shows. */
  readonly trigger: ReadonlyArray<unknown>
  readonly nodes: ReadonlyArray<MenuNode>
}

/**
 * `<MenubarMenu>` with its `<MenubarTrigger>` and `<MenubarContent>`:
 * the options of the trigger and of the content, then the content's nodes.
 *
 * ```ts
 * MenubarMenu(
 *   { value: "file", trigger: ["File"] },
 *   MenubarItem({ value: "new" }, "New Tab")
 * )
 * ```
 */
const MenubarMenu = (
  options: Omit<MenubarMenuSpec, "kind" | "nodes" | "trigger"> & { readonly trigger: unknown },
  ...nodes: ReadonlyArray<MenuNode>
): MenubarMenuSpec => ({
  ...options,
  kind: "menubarMenu",
  trigger: Array.isArray(options.trigger) ? options.trigger : [options.trigger],
  nodes
})

export interface MenubarOptions extends Omit<MenuContentOptions, "className"> {
  readonly key?: string | undefined
  /** `<Menubar className>`. */
  readonly className?: string | undefined
  readonly menus: ReadonlyArray<MenubarMenuSpec>
}

/** `<Menubar>`: the bar and its menus. */
const Menubar = <M>(h: Html.H<M>, options: MenubarOptions) =>
  (KitMenubar as any)(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { modal: false },
    view: (bar: any) =>
      bar.root(h.div.attr("class", cn(rootClass, options.className))).children(
        ...options.menus.map((menu) => {
          const { kind: _kind, value, triggerClassName, trigger, nodes, ...content } = menu
          return renderMenu(h, {
            key: `${options.key ?? "menubar"}-${value}`,
            modal: false,
            content,
            nodes,
            trigger: h.button.attr("type", "button").attr("class", cn(triggerClass, triggerClassName)).children(...(trigger as any)),
            triggerKind: "button",
            theme
          })
        })
      )
  })

/** `<MenubarShortcut>`. */
const MenubarShortcut = <M>(h: Html.H<M>, options: { readonly className?: string | undefined } = {}) =>
  h.span.attr("class", cn("ml-auto text-xs tracking-widest text-muted-foreground", options.className))

export {
  checkboxItem as MenubarCheckboxItem,
  group as MenubarGroup,
  item as MenubarItem,
  label as MenubarLabel,
  Menubar,
  MenubarMenu,
  MenubarShortcut,
  radioGroup as MenubarRadioGroup,
  radioItem as MenubarRadioItem,
  separator as MenubarSeparator,
  sub as MenubarSub
}
