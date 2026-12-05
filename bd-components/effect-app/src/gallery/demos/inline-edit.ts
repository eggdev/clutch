import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { InlineEdit } from "@/components/ui/inline-edit"

const Message = UiSchema.TaggedEnum({
  Renamed: { value: Schema.String },
  Cancelled: {},
  ChangedEmpty: { value: Schema.String }
})

export default Html.component({
  name: "InlineEditDemo",
  model: Schema.Struct({ title: Schema.String, empty: Schema.String, log: Schema.String }),
  message: Message
}).make({
  init: () => ({ title: "Quarterly report", empty: "", log: "none" }),
  update: {
    Renamed: ($, { value }) => $.evolve({ title: value, log: `confirmed ${value}` }),
    Cancelled: ($) => $.evolve({ log: "cancelled" }),
    ChangedEmpty: ($, { value }) => $.evolve({ empty: value })
  },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-4").children(
      InlineEdit(h, {
        key: "title",
        value: model.title,
        onConfirm: (value) => Message.Renamed({ value }),
        onCancel: () => Message.Cancelled()
      }),
      InlineEdit(h, {
        key: "empty",
        value: model.empty,
        onConfirm: (value) => Message.ChangedEmpty({ value }),
        placeholder: "Add a subtitle"
      }),
      InlineEdit(h, { key: "locked", value: "Locked title", onConfirm: () => undefined, disabled: true }),
      h.p.class("text-sm text-muted-foreground").children(`Last: ${model.log}`)
    )
})
