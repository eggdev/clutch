import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { TagInput } from "@/components/ui/ix-tag-input"

const Message = UiSchema.TaggedEnum({
  Changed: { tags: Schema.Array(Schema.String) }
})

export default Html.component({
  name: "IxTagInputDemo",
  model: Schema.Struct({ tags: Schema.Array(Schema.String) }),
  message: Message
}).make({
  init: () => ({ tags: ["Design", "Motion", "Layout", "Typography"] }),
  update: { Changed: ($, { tags }) => $.evolve({ tags }) },
  view: (h, model) =>
    h.div.class("flex w-[420px] flex-col gap-6").children(
      TagInput(h, {
        key: "topics",
        label: "Topics",
        value: model.tags,
        onChange: (tags) => Message.Changed({ tags })
      }),
      h.p.key("echo").class("text-sm text-muted-foreground").children(`Topics: ${model.tags.join(", ") || "none"}`),
      TagInput(h, {
        key: "limited",
        label: "Limited",
        defaultValue: ["one", "two"],
        max: 4,
        placeholder: "Up to four",
        validate: (candidate) => !/^\d/.test(candidate)
      })
    )
})
