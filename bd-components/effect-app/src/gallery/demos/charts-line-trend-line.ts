import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { TrendLine } from "@/components/ui/charts/trend-line"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const rows = (slope: number, phase: number, base: number) =>
  Array.from({ length: 30 }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    value: Math.round(base + i * slope + Math.sin(i * 0.8 + phase) * 90 + Math.cos(i * 2.1) * 35),
    cost: Math.round(base * 0.6 + i * slope * 0.4 + Math.cos(i * 0.5 + phase) * 60)
  }))

const datasets = [rows(14, 0, 700), rows(-9, 1.4, 1500)]

const Message = UiSchema.TaggedEnum({ ChangedData: {} })

export default Html.component({
  name: "ChartsLineTrendLineDemo",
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
        key: "charts-line-trend-line",
        data: datasets[model.dataset] as never,
        children: [
          Grid({ horizontal: true }),
          Line({ dataKey: "value" }),
          Line({ dataKey: "cost", stroke: "var(--chart-2)" }),
          TrendLine({ dataKey: "value", strokeStyle: "gradient", fadeEdges: true, gradientEnd: "var(--chart-3)" }),
          TrendLine({ dataKey: "cost", stroke: "var(--chart-2)", strokeWidth: 1.5 }),
          XAxis(),
          YAxis(),
          ChartTooltip()
        ]
      }),
      Button(h, { size: "sm", variant: "outline", className: "w-fit" }).on("click", Message.ChangedData()).children("Change data")
    )
})
