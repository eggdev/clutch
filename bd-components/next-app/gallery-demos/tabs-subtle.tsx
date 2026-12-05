"use client"
import * as React from "react"
import { Activity, Settings, Users } from "lucide-react"
import { TabsSubtle, TabsSubtleItem, TabsSubtlePanel } from "@/components/ui/tabs-subtle"

export default function Demo() {
  const [tab, setTab] = React.useState("overview")
  return (
    <div className="flex w-80 flex-col gap-4">
      <TabsSubtle value={tab} onValueChange={setTab}>
        <TabsSubtleItem value="overview" icon={<Activity className="size-3.5" />}>
          Overview
        </TabsSubtleItem>
        <TabsSubtleItem value="members" icon={<Users className="size-3.5" />}>
          Members
        </TabsSubtleItem>
        <TabsSubtleItem value="settings" icon={<Settings className="size-3.5" />}>
          Settings
        </TabsSubtleItem>
      </TabsSubtle>
      <TabsSubtlePanel value="overview" activeValue={tab} className="text-sm text-muted-foreground">
        Overview of recent activity across the workspace.
      </TabsSubtlePanel>
      <TabsSubtlePanel value="members" activeValue={tab} className="text-sm text-muted-foreground">
        Everyone with access to this workspace, and their roles.
      </TabsSubtlePanel>
      <TabsSubtlePanel value="settings" activeValue={tab} className="text-sm text-muted-foreground">
        Rename the workspace, manage billing and notifications.
      </TabsSubtlePanel>
    </div>
  )
}
