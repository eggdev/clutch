import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { SliderDetents } from "@/components/ui/ix-slider-detents"

const Message = UiSchema.TaggedEnum({
  ChangedVolume: { value: Schema.Number },
  ChangedBudget: { value: Schema.Number }
})

export default Html.component({
  name: "IxSliderDetentsDemo",
  model: Schema.Struct({ volume: Schema.Number, budget: Schema.Number }),
  message: Message
}).make({
  init: () => ({ volume: 50, budget: 1800 }),
  update: {
    ChangedVolume: ($, { value }) => $.evolve({ volume: value }),
    ChangedBudget: ($, { value }) => $.evolve({ budget: value })
  },
  view: (h, model) =>
    h.div.class("flex w-[480px] flex-col gap-8").children(
      SliderDetents(h, {
        key: "volume",
        label: "Volume",
        value: model.volume,
        onValueChange: (value) => Message.ChangedVolume({ value }),
        detents: [
          { value: 0, label: "Mute" },
          { value: 50, label: "Half" },
          { value: 100, label: "Max" }
        ],
        format: (v) => `${v}%`
      }),
      SliderDetents(h, {
        key: "budget",
        label: "Monthly budget",
        min: 800,
        max: 3200,
        step: 50,
        value: model.budget,
        onValueChange: (value) => Message.ChangedBudget({ value }),
        detents: [1200, 1800, 2400],
        format: (v) => `$${v.toLocaleString("en-US")}`
      }),
      SliderDetents(h, { key: "locked", label: "Locked", value: 30, onValueChange: () => undefined, disabled: true })
    )
})
