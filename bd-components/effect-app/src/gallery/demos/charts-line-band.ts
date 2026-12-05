import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Band } from "@/components/ui/charts/band"
import { Button } from "@/components/ui/button"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const rows = (scale: number, phase: number) =>
  Array.from({ length: 24 }, (_, i) => {
    const value = Math.round((900 + Math.sin(i * 0.6 + phase) * 220 + i * 14) * scale)
    const spread = Math.round((90 + 40 * Math.sin(i * 0.9)) * scale)
    return { date: new Date(2025, 0, 1 + i), value, upper: value + spread, lower: value - spread }
  })

const datasets = [rows(1, 0), rows(2.4, 1.2)]

const Message = UiSchema.TaggedEnum({ ChangedData: {} })

export default Html.component({
  name: "ChartsLineBandDemo",
  model: Schema.Struct({ dataset: Schema.Number }),
  message: Message
}).make({
  init: () => ({ dataset: 0 }),
  update: {
    ChangedData: ($) => $.evolve({ dataset: ($.model.dataset + 1) % datasets.length })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      LineChart(h, {
        key: "charts-line-band",
        data: datasets[model.dataset] as never,
        children: [
          Grid({ horizontal: true }),
          Band({
            upperKey: "upper",
            lowerKey: "lower",
            label: "Range",
            fillType: "gradient",
            fillOpacity: 0.3,
            fadeEdges: "right",
            upperStroke: { strokeDasharray: "4,3" }
          }),
          Line({ dataKey: "value" }),
          XAxis(),
          YAxis(),
          ChartTooltip()
        ]
      }),
      Button(h, { size: "sm", variant: "outline", className: "w-fit" }).on("click", Message.ChangedData()).children("Change data")
    )
})
