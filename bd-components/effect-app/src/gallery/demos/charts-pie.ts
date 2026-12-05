import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { PieCenter } from "@/components/ui/charts/pie-center"
import { PieChart } from "@/components/ui/charts/pie-chart"
import { PieSlice } from "@/components/ui/charts/pie-slice"

const datasets = {
  base: [
    { label: "Chrome", value: 420 },
    { label: "Safari", value: 260 },
    { label: "Firefox", value: 180 },
    { label: "Edge", value: 120 },
    { label: "Other", value: 60 }
  ],
  shuffle: [
    { label: "Chrome", value: 250 },
    { label: "Safari", value: 340 },
    { label: "Firefox", value: 90 },
    { label: "Edge", value: 210 },
    { label: "Other", value: 140 }
  ]
}
type Key = keyof typeof datasets

const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) }
})

export default Html.component({
  name: "ChartsPieDemo",
  model: Schema.Struct({ key: Schema.String, hovered: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ key: "base", hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index })
  },
  view: (h, model) => {
    const data = datasets[model.key as Key]
    const items = data.map((d, i) => ({ label: d.label, value: d.value, color: colors[i] as string }))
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
      h.div.class("flex items-center gap-10").children(
        PieChart(h, {
          key: "charts-pie-donut",
          cornerRadius: 4,
          data,
          hoveredIndex: model.hovered,
          innerRadius: 70,
          onHoverChange: (index) => Message.Hovered({ index }),
          padAngle: 0.02,
          size: 280,
          children: [...data.map((d, i) => PieSlice({ index: i, showGlow: true })), PieCenter({ prefix: "#" })]
        }),
        h.div.class("w-[220px]").children(
          PieChart(h, {
            key: "charts-pie-grow",
            data,
            hoveredIndex: model.hovered,
            onHoverChange: (index) => Message.Hovered({ index }),
            children: data.map((d, i) => PieSlice({ index: i, hoverEffect: "grow" }))
          })
        ),
        ChartLegend(h, {
          items,
          hoveredIndex: model.hovered,
          onHover: (index) => Message.Hovered({ index }),
          className: "w-48"
        })
      )
    )
  }
})
