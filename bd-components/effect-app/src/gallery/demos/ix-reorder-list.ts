import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ReorderList } from "@/components/ui/ix-reorder-list"

const initial = [
  { id: "walk", title: "Unit walkthrough", meta: "9:00" },
  { id: "keys", title: "Key handoff", meta: "9:30" },
  { id: "photos", title: "Move-in photos", meta: "10:15" },
  { id: "meter", title: "Meter readings", meta: "11:00" },
  { id: "lease", title: "Lease signing", meta: "13:30" }
]

const Message = UiSchema.TaggedEnum({
  Reordered: { ids: Schema.Array(Schema.String) },
  Committed: { ids: Schema.Array(Schema.String) }
})

export default Html.component({
  name: "IxReorderListDemo",
  model: Schema.Struct({ order: Schema.Array(Schema.String), committed: Schema.String }),
  message: Message
}).make({
  init: () => ({ order: initial.map((item) => item.id), committed: "none" }),
  update: {
    Reordered: ($, { ids }) => $.evolve({ order: ids }),
    Committed: ($, { ids }) => $.evolve({ committed: ids.join(", ") })
  },
  view: (h, model) => {
    const items = model.order.map((id) => initial.find((item) => item.id === id)!)
    return h.div.class("flex w-[420px] flex-col gap-3").children(
      ReorderList(h, {
        key: "schedule",
        items,
        getId: (item) => item.id,
        getLabel: (item) => item.title,
        onReorder: (next) => Message.Reordered({ ids: next.map((item) => item.id) }),
        onCommit: (next) => Message.Committed({ ids: next.map((item) => item.id) }),
        label: "Move-in schedule",
        children: (item) =>
          h.div.class("flex items-center justify-between text-sm").children(
            h.span.class("font-medium").children(item.title),
            h.span.class("text-xs text-muted-foreground").children(item.meta)
          )
      }),
      h.p.class("text-xs text-muted-foreground").children(`Committed: ${model.committed}`)
    )
  }
})
