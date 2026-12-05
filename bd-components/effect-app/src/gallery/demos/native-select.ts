import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { NativeSelect } from "@/components/ui/native-select"

const Message = UiSchema.TaggedEnum({ Picked: { fruit: Schema.String } })

export default Html.component({
  name: "NativeSelectDemo",
  model: Schema.Struct({ fruit: Schema.String }),
  message: Message
}).make({
  init: () => ({ fruit: "banana" }),
  update: { Picked: ($, { fruit }) => $.evolve({ fruit }) },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-4").children(
      NativeSelect(h, {
        attrs: { "aria-label": "Fruit" },
        value: model.fruit,
        onChange: (fruit) => Message.Picked({ fruit }),
        children: [
          h.option.attr("value", "apple").children("Apple"),
          h.option.attr("value", "banana").children("Banana"),
          h.option.attr("value", "cherry").children("Cherry")
        ]
      }),
      h.p.class("text-sm text-muted-foreground").children(`Selected: ${model.fruit}`),
      NativeSelect(h, {
        attrs: { "aria-label": "Error" },
        error: true,
        children: [h.option.attr("value", "a").children("With error"), h.option.attr("value", "b").children("Other")]
      }),
      NativeSelect(h, {
        attrs: { "aria-label": "Disabled" },
        disabled: true,
        children: [h.option.attr("value", "a").children("Disabled")]
      })
    )
})
