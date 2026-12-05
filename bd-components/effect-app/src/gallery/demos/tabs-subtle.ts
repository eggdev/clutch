import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import SettingsNode from "lucide/dist/esm/icons/settings.js"
import UsersNode from "lucide/dist/esm/icons/users.js"

import { TabsSubtle, TabsSubtlePanel } from "@/components/ui/tabs-subtle"
import { Activity, define, Icon } from "@/lib/icons"

const Settings = define("settings", SettingsNode)
const Users = define("users", UsersNode)

const TabsSubtleDemoMessage = UiSchema.TaggedEnum({
  Selected: { value: Schema.String }
})

export default Html.component({
  name: "TabsSubtleDemo",
  model: Schema.Struct({ tab: Schema.String }),
  message: TabsSubtleDemoMessage
}).make({
  init: () => ({ tab: "overview" }),
  update: {
    Selected: ($, { value }) => $.evolve({ tab: value })
  },
  view: (h, model) =>
    h.div.class("flex w-80 flex-col gap-4").children(
      TabsSubtle(h, {
        key: "demo",
        value: model.tab,
        onValueChange: (value) => TabsSubtleDemoMessage.Selected({ value }),
        view: (t) => [
          t.item({ value: "overview", label: "Overview", icon: Icon(h, Activity, { className: "size-3.5" }) }),
          t.item({ value: "members", label: "Members", icon: Icon(h, Users, { className: "size-3.5" }) }),
          t.item({ value: "settings", label: "Settings", icon: Icon(h, Settings, { className: "size-3.5" }) })
        ]
      }),
      TabsSubtlePanel(h, {
        key: "demo",
        value: "overview",
        activeValue: model.tab,
        className: "text-sm text-muted-foreground",
        view: () => "Overview of recent activity across the workspace."
      }),
      TabsSubtlePanel(h, {
        key: "demo",
        value: "members",
        activeValue: model.tab,
        className: "text-sm text-muted-foreground",
        view: () => "Everyone with access to this workspace, and their roles."
      }),
      TabsSubtlePanel(h, {
        key: "demo",
        value: "settings",
        activeValue: model.tab,
        className: "text-sm text-muted-foreground",
        view: () => "Rename the workspace, manage billing and notifications."
      })
    )
})
