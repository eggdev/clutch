import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { ChartLegendHoverProvider } from "@/components/ui/charts/chart-legend-hover"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { Scatter } from "@/components/ui/charts/scatter"
import { ScatterChart } from "@/components/ui/charts/scatter-chart"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const make = (count: number, base: number, amp: number, phase: number) =>
  Array.from({ length: count }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    alpha: Math.round(base + Math.sin(i * 0.9 + phase) * amp + i * 6),
    beta: Math.round(base * 0.6 + Math.cos(i * 0.7 + phase) * amp * 0.8 + i * 3)
  }))

const datasets = {
  base: make(24, 500, 140, 0),
  shuffle: make(24, 500, 180, 2),
  rescale: make(24, 5000, 1400, 1)
}

type Key = keyof typeof datasets

const buttons: Array<[Key, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["rescale", "Rescale"]
]

const legendItems = [
  { label: "Alpha", value: 540, color: "var(--chart-1)" },
  { label: "Beta", value: 320, color: "var(--chart-2)" }
]

const Message = UiSchema.TaggedEnum({ Selected: { key: Schema.String } })

export default Html.component({
  name: "ChartsScatterDemo",
  model: Schema.Struct({ key: Schema.String }),
  message: Message
}).make({
  init: () => ({ key: "base" }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) =>
    ChartLegendHoverProvider(h, {
      key: "charts-scatter-hover",
      view: (hover) =>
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
          ScatterChart(h, {
            key: "charts-scatter",
            aspectRatio: "3 / 1",
            data: datasets[model.key as Key],
            legendHoveredIndex: hover.hoveredIndex,
            children: [
              Grid({ horizontal: true }),
              Scatter({ dataKey: "alpha" }),
              Scatter({ dataKey: "beta", strokeWidth: 2, radius: 4 }),
              XAxis(),
              YAxis(),
              ChartTooltip()
            ]
          }),
          ChartLegend(h, { items: legendItems, hover, className: "w-64" })
        )
    })
})
