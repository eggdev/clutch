import "../date-picker-clock"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { DatePicker } from "@/components/ui/date-picker"

const Message = UiSchema.TaggedEnum({ Picked: { date: Schema.Any } })

export default Html.component({
  name: "DatePickerDemo",
  model: Schema.Struct({ date: Schema.Any }),
  message: Message
}).make({
  init: () => ({ date: undefined as Date | undefined }),
  update: { Picked: ($, { date }) => $.evolve({ date }) },
  view: (h, model) => {
    const date = model.date as Date | undefined
    return h.div.class("flex w-[280px] flex-col gap-4").children(
      DatePicker(h, { key: "main", value: date, onChange: (value) => Message.Picked({ date: value }) }),
      DatePicker(h, { key: "preset", value: new Date(2026, 5, 21), placeholder: "Preset" }),
      DatePicker(h, { key: "locked", disabled: true, placeholder: "Locked" }),
      h.p.class("text-sm text-muted-foreground").children(`Picked: ${date ? date.toDateString() : "none"}`)
    )
  }
})
