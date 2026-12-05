import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Select } from "@/components/ui/select"

const fruits = [
  { value: "apple", label: "Apple" },
  { value: "banana", label: "Banana" },
  { value: "blueberry", label: "Blueberry" },
  { value: "grapes", label: "Grapes", disabled: true },
  { value: "pineapple", label: "Pineapple" }
]
const vegetables = [
  { value: "carrot", label: "Carrot" },
  { value: "cabbage", label: "Cabbage" },
  { value: "celery", label: "Celery" }
]
const priorities = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" }
]
const sizes = [
  { value: "sm", label: "Small" },
  { value: "md", label: "Medium" },
  { value: "lg", label: "Large" },
  { value: "xl", label: "Extra large" }
]

const Message = UiSchema.TaggedEnum({ ChangedSize: { value: Schema.String } })

export default Html.component({
  name: "SelectDemo",
  model: Schema.Struct({ size: Schema.String }),
  message: Message
}).make({
  init: () => ({ size: "md" }),
  update: { ChangedSize: ($, { value }) => $.evolve({ size: value }) },
  view: (h, model) =>
    h.div.class("flex h-[420px] flex-col gap-8").children(
      h.div.class("flex items-start gap-8").children(
        Select(h, {
          key: "fruit",
          items: [...fruits, ...vegetables],
          placeholder: "Select a fruit",
          view: (s) => [
            s.trigger({ className: "w-[180px]", attrs: { "aria-label": "Fruit" } }, s.value()),
            s.content(
              {},
              s.group("fruits", s.label("fruits", {}, "Fruits"), ...fruits.map((f) => s.item({ value: f.value }))),
              s.separator(),
              s.group("vegetables", s.label("vegetables", {}, "Vegetables"), ...vegetables.map((f) => s.item({ value: f.value })))
            )
          ]
        }),
        Select(h, {
          key: "priority",
          defaultValue: "medium",
          items: priorities,
          placeholder: "Priority",
          view: (s) => [
            s.trigger({ size: "sm", className: "w-[140px]", attrs: { "aria-label": "Priority" } }, s.value()),
            s.content({}, ...priorities.map((p) => s.item({ value: p.value })))
          ]
        }),
        Select(h, {
          key: "locked",
          disabled: true,
          items: [{ value: "never", label: "Never" }],
          placeholder: "Disabled",
          view: (s) => [
            s.trigger({ className: "w-[160px]", attrs: { "aria-label": "Locked" } }, s.value()),
            s.content({}, s.item({ value: "never" }))
          ]
        })
      ),
      h.div.class("flex items-center gap-4").children(
        Select(h, {
          key: "size",
          value: model.size,
          onValueChange: (value) => Message.ChangedSize({ value }),
          items: sizes,
          placeholder: "Size",
          view: (s) => [
            s.trigger({ className: "w-[180px]", attrs: { "aria-label": "Size" } }, s.value()),
            s.content({ className: "rounded-xl" }, ...sizes.map((z) => s.item({ value: z.value, className: "rounded-lg" })))
          ]
        }),
        h.p.class("text-sm text-muted-foreground").children(`Size: ${model.size}`)
      )
    )
})
