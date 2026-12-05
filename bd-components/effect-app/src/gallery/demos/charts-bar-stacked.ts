import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Bar } from "@/components/ui/charts/bar"
import { BarChart } from "@/components/ui/charts/bar-chart"
import { BarXAxis } from "@/components/ui/charts/bar-x-axis"
import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { Grid } from "@/components/ui/charts/grid"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]

const make = (base: number, amp: number, phase: number) =>
  months.map((name, i) => ({
    name,
    desktop: Math.round(base + Math.sin(i * 0.9 + phase) * amp + i * 12),
    mobile: Math.round(base * 0.6 + Math.cos(i * 0.7 + phase) * amp * 0.6 + i * 6),
    tablet: Math.round(base * 0.3 + Math.sin(i * 0.5 + phase) * amp * 0.3 + i * 3)
  }))

const datasets = { base: make(300, 90, 0), shuffle: make(260, 120, 2) }
type Key = keyof typeof datasets

const buttons: Array<[string, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["replay", "Replay"]
]

const legendItems = [
  { label: "Desktop", value: 2840, color: "var(--chart-line-primary, var(--chart-1))" },
  { label: "Mobile", value: 1760, color: "var(--chart-2)" },
  { label: "Tablet", value: 920, color: "var(--chart-3)" }
]

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) }
})

export default Html.component({
  name: "ChartsBarStackedDemo",
  model: Schema.Struct({ key: Schema.String, replay: Schema.Number, hovered: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ key: "base", replay: 0, hovered: null }),
  update: {
    Selected: ($, { key }) => key === "replay" ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      h.div.class("flex gap-2").children(
        buttons.map(([id, label]) =>
          h.button
            .class("rounded-md border border-border px-3 py-1 text-sm")
            .key(id)
            .attr("type", "button")
            .on("click", Message.Selected({ key: id }))
            .children(label)
        )
      ),
      BarChart(h, {
        key: "charts-bar-stacked",
        data: datasets[model.key as Key],
        stacked: true,
        stackGap: 2,
        revealSignature: String(model.replay),
        legendHoveredIndex: model.hovered,
        children: [
          Grid({ horizontal: true }),
          Bar({ dataKey: "desktop" }),
          Bar({ dataKey: "mobile", fill: "var(--chart-2)" }),
          Bar({ dataKey: "tablet", fill: "var(--chart-3)" }),
          BarXAxis(),
          ChartTooltip()
        ]
      }),
      ChartLegend(h, {
        items: legendItems,
        hoveredIndex: model.hovered,
        onHover: (index) => Message.Hovered({ index }),
        className: "w-64"
      })
    )
})
