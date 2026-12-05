import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Toggle } from "@/components/ui/toggle"

const Message = UiSchema.TaggedEnum({ ChangedPressed: { pressed: Schema.Boolean } })

export default Html.component({
  name: "ToggleDemo",
  model: Schema.Struct({ pressed: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ pressed: false }),
  update: { ChangedPressed: ($, { pressed }) => $.evolve({ pressed }) },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      h.div.class("flex items-center gap-3").children(
        Toggle(h, { key: "bold", attrs: { "aria-label": "Toggle bold" }, children: ["Bold"] }),
        Toggle(h, { key: "italic", variant: "outline", attrs: { "aria-label": "Toggle italic" }, children: ["Italic"] }),
        Toggle(h, {
          key: "small",
          size: "sm",
          defaultPressed: true,
          attrs: { "aria-label": "Toggle small" },
          children: ["Small"]
        }),
        Toggle(h, { key: "large", size: "lg", attrs: { "aria-label": "Toggle large" }, children: ["Large"] }),
        Toggle(h, { key: "disabled", disabled: true, attrs: { "aria-label": "Toggle disabled" }, children: ["Disabled"] })
      ),
      h.div.class("flex items-center gap-3").children(
        Toggle(h, {
          key: "controlled",
          variant: "outline",
          pressed: model.pressed,
          onPressedChange: (pressed) => Message.ChangedPressed({ pressed }),
          attrs: { "aria-label": "Toggle controlled" },
          children: [`Controlled: ${model.pressed ? "on" : "off"}`]
        })
      )
    )
})
