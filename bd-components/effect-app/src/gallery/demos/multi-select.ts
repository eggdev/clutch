import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { MultiSelect } from "@/components/ui/multi-select"

const options = [
  { label: "Vanilla", value: "vanilla" },
  { label: "Chocolate", value: "chocolate" },
  { label: "Strawberry", value: "strawberry" },
  { label: "Pistachio", value: "pistachio" }
]

const Message = UiSchema.TaggedEnum({
  ChangedFlavors: { value: Schema.Array(Schema.String) },
  ChangedMany: { value: Schema.Array(Schema.String) }
})

export default Html.component({
  name: "MultiSelectDemo",
  model: Schema.Struct({ flavors: Schema.Array(Schema.String), many: Schema.Array(Schema.String) }),
  message: Message
}).make({
  init: () => ({ flavors: ["vanilla"], many: [] }),
  update: {
    ChangedFlavors: ($, { value }) => $.evolve({ flavors: value }),
    ChangedMany: ($, { value }) => $.evolve({ many: value })
  },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-4").children(
      MultiSelect(h, {
        key: "flavors",
        options,
        value: model.flavors,
        onChange: (value) => Message.ChangedFlavors({ value })
      }),
      h.p.class("text-sm text-muted-foreground").children(`Selected: ${model.flavors.join(", ") || "none"}`),
      MultiSelect(h, {
        key: "many",
        options,
        value: model.many,
        placeholder: "Pick flavors",
        onChange: (value) => Message.ChangedMany({ value })
      }),
      MultiSelect(h, { key: "locked", options, value: ["chocolate"], disabled: true })
    )
})
