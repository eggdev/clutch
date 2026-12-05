import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ToggleGroup } from "@/components/ui/toggle-group"

const Message = UiSchema.TaggedEnum({ ChangedRange: { value: Schema.String } })

export default Html.component({
  name: "ToggleGroupDemo",
  model: Schema.Struct({ value: Schema.String }),
  message: Message
}).make({
  init: () => ({ value: "week" }),
  update: { ChangedRange: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.div.class("flex flex-col gap-6").children(
      ToggleGroup(h, {
        key: "align",
        type: "single",
        defaultValue: "center",
        attrs: { "aria-label": "Alignment" },
        view: (g) =>
          g.root().children(
            g.item("left").children("Left"),
            g.item("center").children("Center"),
            g.item("right").children("Right")
          )
      }),
      ToggleGroup(h, {
        key: "format",
        type: "multiple",
        defaultValue: ["bold"],
        className: "w-fit",
        attrs: { "aria-label": "Formatting" },
        view: (g) =>
          g.root().children(
            g.item("bold").children("Bold"),
            g.item("italic").children("Italic"),
            g.item("underline", { disabled: true }).children("Underline")
          )
      }),
      ToggleGroup(h, {
        key: "range",
        type: "single",
        value: model.value,
        onValueChange: (next) => (next === "" ? undefined : Message.ChangedRange({ value: next as string })),
        spacing: "0",
        className: "w-fit",
        attrs: { "aria-label": "Range" },
        view: (g) =>
          g.root().children(
            g.item("day").children("Day"),
            g.item("week").children("Week"),
            g.item("month").children("Month")
          )
      }),
      h.p.class("text-sm text-muted-foreground").children(`Range: ${model.value}`)
    )
})
