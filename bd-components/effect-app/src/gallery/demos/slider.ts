import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Slider } from "@/components/ui/slider"

const Message = UiSchema.TaggedEnum({
  ChangedValue: { value: Schema.Array(Schema.Number) },
  ChangedRange: { value: Schema.Array(Schema.Number) },
  Committed: { value: Schema.Array(Schema.Number) }
})

export default Html.component({
  name: "SliderDemo",
  model: Schema.Struct({
    value: Schema.Array(Schema.Number),
    range: Schema.Array(Schema.Number),
    committed: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ value: [40], range: [25, 75], committed: "none" }),
  update: {
    ChangedValue: ($, { value }) => $.evolve({ value }),
    ChangedRange: ($, { value }) => $.evolve({ range: value }),
    Committed: ($, { value }) => $.evolve({ committed: value.join(",") })
  },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-8").children(
      Slider(h, { key: "volume", defaultValue: [50], max: 100, step: 1, attrs: { "aria-label": "Volume" } }),
      Slider(h, { key: "stepped", defaultValue: [20], max: 100, step: 5, attrs: { "aria-label": "Stepped" } }),
      Slider(h, { key: "disabled", defaultValue: [30], max: 100, step: 1, disabled: true, attrs: { "aria-label": "Disabled" } }),
      h.div.class("flex flex-col gap-2").children(
        Slider(h, {
          key: "controlled",
          value: model.value,
          onValueChange: (value) => Message.ChangedValue({ value }),
          max: 100,
          step: 10,
          attrs: { "aria-label": "Controlled" }
        }),
        h.p.class("text-sm text-muted-foreground").children(`Value: ${model.value[0]}`)
      ),
      h.div.class("flex flex-col gap-2").children(
        Slider(h, {
          key: "range",
          value: model.range,
          onValueChange: (value) => Message.ChangedRange({ value }),
          onValueCommit: (value) => Message.Committed({ value }),
          max: 100,
          step: 5,
          minStepsBetweenThumbs: 2,
          attrs: { "aria-label": "Range" }
        }),
        h.p.class("text-sm text-muted-foreground").children(`Range: ${model.range.join(", ")} (committed ${model.committed})`)
      ),
      Slider(h, { key: "three", defaultValue: [10, 50, 90], max: 100, step: 1, attrs: { "aria-label": "Three" } }),
      Slider(h, { key: "preserve", defaultValue: [30, 60], max: 100, step: 10, preserveThumbOrder: true, attrs: { "aria-label": "Preserve" } }),
      Slider(h, { key: "rtl", defaultValue: [30], max: 100, step: 1, dir: "rtl", attrs: { "aria-label": "Rtl" } }),
      Slider(h, { key: "inverted", defaultValue: [30], max: 100, step: 1, inverted: true, attrs: { "aria-label": "Inverted" } }),
      Slider(h, { key: "rtl-inverted", defaultValue: [30], max: 100, step: 1, dir: "rtl", inverted: true, attrs: { "aria-label": "Rtl inverted" } }),
      h.div.class("flex gap-8").children(
        Slider(h, { key: "vertical", defaultValue: [40], max: 100, step: 1, orientation: "vertical", className: "h-32 w-2 flex-col", attrs: { "aria-label": "Vertical" } }),
        Slider(h, { key: "vertical-inverted", defaultValue: [40], max: 100, step: 1, orientation: "vertical", inverted: true, className: "h-32 w-2 flex-col", attrs: { "aria-label": "Vertical inverted" } })
      ),
      h.form.class("flex flex-col gap-2").children(
        Slider(h, { key: "in-form", defaultValue: [20, 80], max: 100, step: 1, name: "budget", attrs: { "aria-label": "In form" } })
      )
    )
})
