import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Sidebar: navigation sidebar component
// Clean left nav with bg-background, border-r border-border

export interface SidebarClassOptions {
  readonly className?: string | undefined
}

export interface SidebarOptions extends SidebarClassOptions {
  readonly collapsed?: boolean | undefined
}

/** The sidebar's root `<div>`: 16rem wide, 4rem when `collapsed`. */
const Sidebar = <M>(h: Html.H<M>, options: SidebarOptions = {}) =>
  h.div
    // React prints a boolean `data-` prop as "true" or "false".
    .attr("data-collapsed", options.collapsed === undefined ? undefined : String(options.collapsed))
    .attr(
      "class",
      cn(
        "flex h-full flex-col border-r border-border bg-background",
        "transition-[width] duration-base",
        options.collapsed ? "w-16" : "w-60",
        options.className
      )
    )

const SidebarHeader = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.attr("class", cn("flex h-14 items-center border-b border-border px-4", options.className))

const SidebarContent = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.attr("class", cn("flex flex-1 flex-col gap-1 overflow-y-auto p-2", options.className))

const SidebarFooter = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.attr("class", cn("border-t border-border p-2", options.className))

export interface SidebarItemOptions extends SidebarOptions {
  /** The icon, such as `Icon(h, Activity)`; wrapped in a 16px slot. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly icon?: any
  readonly label: string
  readonly active?: boolean | undefined
}

/**
 * A nav button. Returns the `<button>`, with the icon and label already its
 * children; the caller adds handlers.
 */
const SidebarItem = <M>(h: Html.H<M>, options: SidebarItemOptions) => {
  const { className, icon, label, active, collapsed } = options
  return h.button.attr(
    "class",
    cn(
      "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
      active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
      collapsed && "justify-center px-2",
      className
    )
  ).children(
    icon ? h.span.attr("class", "shrink-0 [&>svg]:h-4 [&>svg]:w-4").key("icon").children(icon) : null,
    !collapsed ? h.span.attr("class", "truncate").key("label").children(label) : null
  )
}

const SidebarGroup = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.attr("class", cn("flex flex-col gap-0.5", options.className))

const SidebarGroupLabel = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.p.attr(
    "class",
    cn("mb-1 px-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground/60", options.className)
  )

export {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarItem,
  SidebarGroup,
  SidebarGroupLabel
}
