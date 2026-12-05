import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Switch } from "@/components/ui/switch"

const Message = UiSchema.TaggedEnum({ ChangedControlled: { on: Schema.Boolean } })

const row = <M>(h: Html.H<M>, control: unknown, htmlFor: string, label: string) =>
  h.div.class("flex items-center gap-2").children(
    control as any,
    h.label.class("text-sm").attr("for", htmlFor).children(label)
  )

export default Html.component({
  name: "SwitchDemo",
  model: Schema.Struct({ on: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ on: false }),
  update: { ChangedControlled: ($, { on }) => $.evolve({ on }) },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      row(h, Switch(h, { id: "airplane" }), "airplane", "Airplane mode"),
      row(h, Switch(h, { id: "notify", defaultChecked: true }), "notify", "Notifications"),
      row(h, Switch(h, { id: "off", disabled: true }), "off", "Disabled"),
      row(h, Switch(h, { id: "off-on", disabled: true, defaultChecked: true }), "off-on", "Disabled on"),
      row(
        h,
        Switch(h, {
          id: "controlled",
          checked: model.on,
          onCheckedChange: (on) => Message.ChangedControlled({ on })
        }),
        "controlled",
        `Controlled: ${model.on ? "on" : "off"}`
      )
    )
})
