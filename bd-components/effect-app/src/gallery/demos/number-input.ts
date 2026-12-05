import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { NumberInput } from "@/components/ui/number-input"

const Message = UiSchema.TaggedEnum({ Changed: { value: Schema.Number } })

export default Html.component({
  name: "NumberInputDemo",
  model: Schema.Struct({ quantity: Schema.Number }),
  message: Message
}).make({
  init: () => ({ quantity: 2 }),
  update: {
    Changed: (_, { value }) => ({ quantity: value })
  },
  view: (h, model) =>
    h.div.class("flex w-[240px] flex-col gap-4").children(
      NumberInput(h, { value: model.quantity, min: 0, max: 10, onChange: (value) => Message.Changed({ value }) }),
      NumberInput(h, { value: 5, disabled: true })
    )
})
