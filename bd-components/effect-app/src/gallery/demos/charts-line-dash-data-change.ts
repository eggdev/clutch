import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const make = (count: number, base: number, amp: number, drift: number, phase: number) =>
  Array.from({ length: count }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    value: Math.round(base + Math.sin(i * 0.6 + phase) * amp + i * drift)
  }))

const datasets = {
  base: make(24, 900, 220, 14, 0),
  shuffle: make(24, 900, 260, 10, 2),
  rescale: make(24, 90000, 22000, 1400, 1),
  longer: make(40, 900, 220, 14, 0)
}

type Key = keyof typeof datasets

const buttons: Array<[Key, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["rescale", "Rescale"],
  ["longer", "Longer"]
]

const Message = UiSchema.TaggedEnum({ Selected: { key: Schema.String } })

export default Html.component({
  name: "ChartsLineDashDataChangeDemo",
  model: Schema.Struct({ key: Schema.String }),
  message: Message
}).make({
  init: () => ({ key: "base" }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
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
      LineChart(h, {
        key: "charts-line-dash-data-change",
        data: datasets[model.key as Key],
        children: [Grid({ horizontal: true }), Line({ dataKey: "value", dashFromIndex: 16 }), XAxis(), YAxis(), ChartTooltip()]
      })
    )
})
