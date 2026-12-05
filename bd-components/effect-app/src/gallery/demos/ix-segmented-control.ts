import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { SegmentedControl } from "@/components/ui/ix-segmented-control"

const ranges = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" }
]

const layouts = [
  { value: "list", label: "List" },
  { value: "grid", label: "Grid" },
  { value: "board", label: "Board", disabled: true },
  { value: "map", label: "Map" }
]

const Message = UiSchema.TaggedEnum({ ChangedLayout: { value: Schema.String } })

export default Html.component({
  name: "IxSegmentedControlDemo",
  model: Schema.Struct({ layout: Schema.String }),
  message: Message
}).make({
  init: () => ({ layout: "list" }),
  update: { ChangedLayout: ($, { value }) => $.evolve({ layout: value }) },
  view: (h, model) =>
    h.div.class("flex flex-col gap-6").children(
      SegmentedControl(h, { key: "range", label: "Range", options: ranges, defaultValue: "week" }),
      SegmentedControl(h, {
        key: "layout",
        label: "Layout",
        options: layouts,
        value: model.layout,
        onValueChange: (value) => Message.ChangedLayout({ value }),
        className: "w-80"
      }),
      h.p.class("text-sm text-muted-foreground").children(`Layout: ${model.layout}`)
    )
})
