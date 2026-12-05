"use client"
import * as React from "react"
import { Activity, Calendar, ChevronLeft, ChevronRight, FileText, Search, Star } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarItem,
} from "@/components/ui/sidebar"

const workspace = [
  { id: "activity", label: "Activity", icon: Activity },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "search", label: "Search", icon: Search },
]

const library = [
  { id: "documents", label: "Documents", icon: FileText },
  { id: "starred", label: "Starred", icon: Star },
]

export default function Demo() {
  const [collapsed, setCollapsed] = React.useState(false)
  const [active, setActive] = React.useState("activity")
  const item = (entry: { id: string; label: string; icon: typeof Activity }) => (
    <SidebarItem
      key={entry.id}
      icon={<entry.icon />}
      label={entry.label}
      active={active === entry.id}
      collapsed={collapsed}
      aria-label={entry.label}
      onClick={() => setActive(entry.id)}
    />
  )
  return (
    <div className="flex h-[420px] items-start gap-6">
      <Sidebar collapsed={collapsed} className="rounded-lg border">
        <SidebarHeader>
          <span className="truncate text-sm font-semibold">Acme</span>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            {collapsed ? null : <SidebarGroupLabel>Workspace</SidebarGroupLabel>}
            {workspace.map(item)}
          </SidebarGroup>
          <SidebarGroup className="mt-3">
            {collapsed ? null : <SidebarGroupLabel>Library</SidebarGroupLabel>}
            {library.map(item)}
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarItem label="Account" collapsed={collapsed} icon={<Star />} aria-label="Account" />
        </SidebarFooter>
      </Sidebar>
      <Button variant="outline" size="sm" onClick={() => setCollapsed((c) => !c)}>
        {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
        {collapsed ? "Expand" : "Collapse"}
      </Button>
    </div>
  )
}
