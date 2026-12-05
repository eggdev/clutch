import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Input } from "@/components/ui/input"
import { PasswordStrength } from "@/components/ui/ix-password-strength"

const Message = UiSchema.TaggedEnum({ Changed: { value: Schema.String } })

export default Html.component({
  name: "IxPasswordStrengthDemo",
  model: Schema.Struct({ value: Schema.String }),
  message: Message
}).make({
  init: () => ({ value: "" }),
  update: { Changed: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-3").children(
      h.label.attr("for", "pw").class("text-sm font-medium").children("Password"),
      Input(h)
        .attrs({ id: "pw", type: "text", placeholder: "Choose a password" })
        .value(model.value)
        .on("input", ({ value }) => Message.Changed({ value })),
      PasswordStrength(h, { key: "pw", value: model.value })
    )
})
