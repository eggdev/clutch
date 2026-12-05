import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Tabs } from "@/components/ui/ix-tabs"

const items = [
  { value: "overview", label: "Overview" },
  { value: "activity", label: "Activity" },
  { value: "billing", label: "Billing", disabled: true },
  { value: "settings", label: "Settings" }
]

const Message = UiSchema.TaggedEnum({ ChangedValue: { value: Schema.String } })

export default Html.component({
  name: "IxTabsDemo",
  model: Schema.Struct({ value: Schema.String }),
  message: Message
}).make({
  init: () => ({ value: "overview" }),
  update: { ChangedValue: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.div.class("flex w-[480px] flex-col gap-6").children(
      Tabs(h, {
        key: "account",
        items,
        label: "Account sections",
        defaultValue: "overview",
        renderPanel: (v) => h.div.class("p-4").children(`Panel for ${v}`)
      }),
      Tabs(h, {
        key: "manual",
        items,
        label: "Manual sections",
        activation: "manual",
        value: model.value,
        onValueChange: (value) => Message.ChangedValue({ value }),
        renderPanel: (v) => h.div.class("p-4").children(`Manual panel for ${v}`)
      }),
      h.p.class("text-sm text-muted-foreground").children(`Selected: ${model.value}`)
    )
})
