import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { RadarArea } from "@/components/ui/charts/radar-area"
import { RadarAxis } from "@/components/ui/charts/radar-axis"
import { RadarChart } from "@/components/ui/charts/radar-chart"
import { RadarGrid } from "@/components/ui/charts/radar-grid"
import { RadarLabels } from "@/components/ui/charts/radar-labels"

const metrics = [
  { key: "speed", label: "Speed" },
  { key: "power", label: "Power" },
  { key: "range", label: "Range" },
  { key: "cost", label: "Cost" },
  { key: "safety", label: "Safety" }
]

const datasets = {
  base: [
    { label: "Alpha", color: "var(--chart-1)", values: { speed: 80, power: 60, range: 70, cost: 40, safety: 90 } },
    { label: "Beta", color: "var(--chart-2)", values: { speed: 50, power: 85, range: 40, cost: 70, safety: 55 } },
    { label: "Gamma", color: "var(--chart-3)", values: { speed: 65, power: 45, range: 90, cost: 55, safety: 35 } }
  ],
  shuffle: [
    { label: "Alpha", color: "var(--chart-1)", values: { speed: 35, power: 90, range: 45, cost: 80, safety: 50 } },
    { label: "Beta", color: "var(--chart-2)", values: { speed: 75, power: 40, range: 85, cost: 30, safety: 70 } },
    { label: "Gamma", color: "var(--chart-3)", values: { speed: 55, power: 70, range: 30, cost: 95, safety: 60 } }
  ]
}
type Key = keyof typeof datasets

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) }
})

export default Html.component({
  name: "ChartsRadarDemo",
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
    const items = data.map((d) => ({ label: d.label, value: 0, color: d.color }))
    const onHoverChange = (index: number | null) => Message.Hovered({ index })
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
        RadarChart(h, {
          key: "charts-radar-large",
          data,
          hoveredIndex: model.hovered,
          metrics,
          onHoverChange,
          size: 320,
          children: [
            RadarGrid(),
            RadarAxis(),
            RadarLabels(),
            ...data.map((_, i) => RadarArea({ index: i, showGlow: true }))
          ]
        }),
        RadarChart(h, {
          key: "charts-radar-static",
          animate: false,
          data,
          hoveredIndex: model.hovered,
          levels: 3,
          margin: 40,
          metrics,
          onHoverChange,
          size: 200,
          children: [
            RadarGrid({ showLabels: false }),
            RadarAxis(),
            RadarLabels({ fontSize: 9, interactive: true, offset: 16 }),
            ...data.map((_, i) => RadarArea({ index: i, showPoints: false, showStroke: false }))
          ]
        }),
        ChartLegend(h, {
          items,
          hoveredIndex: model.hovered,
          onHover: onHoverChange,
          showValue: false,
          className: "w-48"
        })
      )
    )
  }
})
