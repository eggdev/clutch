import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { TagInput } from "@/components/ui/tag-input"

const Message = UiSchema.TaggedEnum({
  ChangedTags: { tags: Schema.Array(Schema.String) },
  ChangedLimited: { tags: Schema.Array(Schema.String) }
})

export default Html.component({
  name: "TagInputDemo",
  model: Schema.Struct({ tags: Schema.Array(Schema.String), limited: Schema.Array(Schema.String) }),
  message: Message
}).make({
  init: () => ({ tags: ["design", "ui"], limited: ["one", "two"] }),
  update: {
    ChangedTags: ($, { tags }) => $.evolve({ tags }),
    ChangedLimited: ($, { tags }) => $.evolve({ limited: tags })
  },
  view: (h, model) =>
    h.div.class("flex w-[420px] flex-col gap-4").children(
      TagInput(h, {
        key: "tags",
        value: model.tags,
        onChange: (tags) => Message.ChangedTags({ tags }),
        attrs: { "aria-label": "Tags" }
      }),
      h.p.class("text-sm text-muted-foreground").children(`Tags: ${model.tags.join(", ") || "none"}`),
      TagInput(h, {
        key: "limited",
        value: model.limited,
        onChange: (tags) => Message.ChangedLimited({ tags }),
        maxTags: 3,
        placeholder: "Up to three",
        attrs: { "aria-label": "Limited" }
      }),
      TagInput(h, { key: "locked", value: ["locked"], disabled: true, attrs: { "aria-label": "Locked" } })
    )
})
