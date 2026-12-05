import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Bar } from "@/components/ui/charts/bar"
import { BarChart } from "@/components/ui/charts/bar-chart"
import { BarXAxis } from "@/components/ui/charts/bar-x-axis"
import { BarYAxis } from "@/components/ui/charts/bar-y-axis"
import { Deadline } from "@/components/ui/charts/deadline"
import { Grid } from "@/components/ui/charts/grid"
import { ReferenceArea } from "@/components/ui/charts/reference-area"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { TrendLine } from "@/components/ui/charts/trend-line"
import { Weekends } from "@/components/ui/charts/weekends"

const rows = (base: number, slope: number, phase: number) =>
  Array.from({ length: 12 }, (_, i) => ({
    date: new Date(2025, 0, 2 + i),
    value: Math.round(base + i * slope + Math.sin(i * 0.9 + phase) * 70)
  }))

const datasets = [rows(180, 14, 0), rows(420, -18, 1.6)]

const Message = UiSchema.TaggedEnum({ ChangedData: {} })

export default Html.component({
  name: "ChartsBarAnnotationsDemo",
  model: Schema.Struct({ dataset: Schema.Number }),
  message: Message
}).make({
  init: () => ({ dataset: 0 }),
  update: {
    ChangedData: ($) => $.evolve({ dataset: ($.model.dataset + 1) % datasets.length })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      Button(h, { size: "sm", variant: "outline", className: "w-fit" }).on("click", Message.ChangedData()).children("Change data"),
      BarChart(h, {
        key: "charts-bar-annotations-vertical",
        data: datasets[model.dataset] as never,
        xDataKey: "date",
        aspectRatio: "3 / 1",
        children: [
          Grid({ horizontal: true }),
          ReferenceArea({ y1: 150, y2: 250, axisLabelColor: "var(--chart-3)" }),
          Weekends(),
          Deadline({ date: new Date(2025, 0, 10), label: "Deadline" }),
          TrendLine({ dataKey: "value", strokeStyle: "gradient", gradientEnd: "var(--chart-3)" }),
          Bar({ dataKey: "value" }),
          BarXAxis(),
          ChartTooltip()
        ]
      }) as never,
      BarChart(h, {
        key: "charts-bar-annotations-horizontal",
        data: datasets[model.dataset] as never,
        xDataKey: "date",
        orientation: "horizontal",
        aspectRatio: "3 / 1",
        margin: { left: 80 },
        children: [
          Grid({ horizontal: false, vertical: true }),
          Weekends({ fillType: "solid" }),
          Deadline({ date: new Date(2025, 0, 10) }),
          TrendLine({ dataKey: "value", stroke: "var(--chart-2)" }),
          Bar({ dataKey: "value" }),
          BarYAxis(),
          ChartTooltip()
        ]
      }) as never
    )
})
