import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { TimePicker } from "@/components/ui/time-picker"

const Message = UiSchema.TaggedEnum({ Changed: { value: Schema.String } })

export default Html.component({
  name: "TimePickerDemo",
  model: Schema.Struct({ last: Schema.String }),
  message: Message
}).make({
  init: () => ({ last: "none" }),
  update: {
    Changed: (_, { value }) => ({ last: value })
  },
  view: (h, model) =>
    h.div.class("flex w-[320px] flex-col items-start gap-4").children(
      TimePicker(h, { key: "default", onChange: (value) => Message.Changed({ value }) }),
      TimePicker(h, { key: "evening", value: "17:45" }),
      TimePicker(h, { key: "disabled", value: "09:30", disabled: true }),
      h.p.class("text-sm text-muted-foreground").children(`Last: ${model.last}`)
    )
})
