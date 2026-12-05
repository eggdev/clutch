import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarItem
} from "@/components/ui/sidebar"
import { Activity, Calendar, ChevronLeft, ChevronRight, FileText, Icon, Search, Star } from "@/lib/icons"

const SidebarDemoMessage = UiSchema.TaggedEnum({
  ToggledCollapsed: {},
  ChoseItem: { id: Schema.String }
})

const workspace = [
  { id: "activity", label: "Activity", icon: Activity },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "search", label: "Search", icon: Search }
]

const library = [
  { id: "documents", label: "Documents", icon: FileText },
  { id: "starred", label: "Starred", icon: Star }
]

export default Html.component({
  name: "SidebarDemo",
  model: Schema.Struct({ collapsed: Schema.Boolean, active: Schema.String }),
  message: SidebarDemoMessage
}).make({
  init: () => ({ collapsed: false, active: "activity" }),
  update: {
    ToggledCollapsed: ($) => $.evolve({ collapsed: !$.model.collapsed }),
    ChoseItem: ($, { id }) => $.evolve({ active: id })
  },
  view: (h, model) => {
    const item = (entry: { id: string; label: string; icon: typeof Activity }) =>
      SidebarItem(h, {
        icon: Icon(h, entry.icon),
        label: entry.label,
        active: model.active === entry.id,
        collapsed: model.collapsed
      })
        .key(entry.id)
        .attr("aria-label", entry.label)
        .on("click", SidebarDemoMessage.ChoseItem({ id: entry.id }))
    return h.div.class("flex h-[420px] items-start gap-6").children(
      Sidebar(h, { collapsed: model.collapsed, className: "rounded-lg border" }).children(
        SidebarHeader(h).children(h.span.class("truncate text-sm font-semibold").children("Acme")),
        SidebarContent(h).children(
          SidebarGroup(h).children(
            model.collapsed ? null : SidebarGroupLabel(h).children("Workspace"),
            workspace.map(item)
          ),
          SidebarGroup(h, { className: "mt-3" }).children(
            model.collapsed ? null : SidebarGroupLabel(h).children("Library"),
            library.map(item)
          )
        ),
        SidebarFooter(h).children(
          SidebarItem(h, { label: "Account", collapsed: model.collapsed, icon: Icon(h, Star) })
            .attr("aria-label", "Account")
        )
      ),
      Button(h, { variant: "outline", size: "sm" })
        .on("click", SidebarDemoMessage.ToggledCollapsed())
        .children(
          Icon(h, model.collapsed ? ChevronRight : ChevronLeft, { className: "size-4" }),
          model.collapsed ? "Expand" : "Collapse"
        )
    )
  }
})
