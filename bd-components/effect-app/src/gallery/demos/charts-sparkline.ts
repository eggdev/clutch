import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { AreaSparkline, BarSparkline, LineSparkline, sparklineHover } from "@/components/ui/charts/sparkline"

interface Row {
  day: number
  value: number
}

const make = (phase: number, base: number): Row[] =>
  Array.from({ length: 24 }, (_, i) => ({
    day: i + 1,
    value: Math.round(base + Math.sin(i * 0.7 + phase) * 30 + Math.cos(i * 0.3) * 12 + i * 2)
  }))

const datasets = { base: make(0, 100), shuffle: make(2, 120) }

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number), value: Schema.NullOr(Schema.Number) }
})

export default Html.component({
  name: "ChartsSparklineDemo",
  model: Schema.Struct({ key: Schema.String, index: Schema.NullOr(Schema.Number), value: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ key: "base", index: null, value: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index, value }) => $.evolve({ index, value })
  },
  view: (h, model) => {
    const data = datasets[model.key as keyof typeof datasets]
    const hover = sparklineHover<Row>(
      { index: model.index, datum: model.index === null ? null : (data[model.index] ?? null) },
      (index, datum) => Message.Hovered({ index, value: datum?.value ?? null })
    )
    return h.div.class("flex flex-col gap-6").children(
      h.div.class("flex gap-2").children(
        (["base", "shuffle"] as const).map((id) =>
          h.button
            .class("rounded-md border border-border px-3 py-1 text-sm")
            .key(id)
            .attr("type", "button")
            .on("click", Message.Selected({ key: id }))
            .children(id === "base" ? "Base" : "Shuffle")
        )
      ),
      h.div.class("text-sm").children(model.index === null ? "Hover a sparkline" : `Day ${model.index + 1}: ${model.value}`),
      h.div.class("flex items-center gap-8").children(
        h.div.class("w-48").children(
          LineSparkline(h, { key: "spark-line", data, dataKey: "value", height: 48, ...hover })
        ),
        h.div.class("w-48").children(
          AreaSparkline(h, { key: "spark-area", data, dataKey: "value", height: 48, ...hover })
        ),
        h.div.class("w-48").children(
          BarSparkline(h, { key: "spark-bar", data, dataKey: "value", height: 48, ...hover })
        )
      ),
      h.div.class("flex items-center gap-8").children(
        h.div.class("w-48").children(
          LineSparkline(h, { key: "spark-line-end", data, dataKey: "value", height: 48, endDot: true, crosshair: "gradient", curve: "linear" })
        ),
        h.div.class("w-48").children(
          AreaSparkline(h, { key: "spark-area-solid", data, dataKey: "value", height: 48, fill: "solid", fillOpacity: 0.15, hoverTransition: false })
        ),
        h.div.class("w-48").children(
          LineSparkline(h, { key: "spark-line-fade", data, dataKey: "value", height: 48, edgeFade: true })
        )
      )
    )
  }
})
