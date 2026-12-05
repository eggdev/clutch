import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineBackdrop } from "@/components/ui/charts/line-backdrop"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const rows = (scale: number, phase: number) =>
  Array.from({ length: 28 }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    value: Math.round((600 + Math.sin(i * 0.45 + phase) * 260 + i * 12) * scale)
  }))

const datasets = [rows(1, 0), rows(1.9, 1.7)]

const Message = UiSchema.TaggedEnum({ ChangedData: {} })

export default Html.component({
  name: "ChartsLineBackdropDemo",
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
        key: "charts-line-backdrop",
        data: datasets[model.dataset] as never,
        children: [
          Grid({ horizontal: true }),
          LineBackdrop({ dataKey: "value", side: "above" }),
          Line({ dataKey: "value" }),
          XAxis(),
          YAxis(),
          ChartTooltip()
        ]
      }),
      Button(h, { size: "sm", variant: "outline", className: "w-fit" }).on("click", Message.ChangedData()).children("Change data"),
      // Custom children replace the radial gradient, clipped to the same region.
      LineChart(h, {
        key: "charts-line-backdrop-children",
        data: datasets[model.dataset] as never,
        children: [
          Grid({ horizontal: true }),
          LineBackdrop({
            dataKey: "value",
            side: "below",
            children: h.rect
              .attr("x", "0")
              .attr("y", "0")
              .attr("width", "2000")
              .attr("height", "2000")
              .attr("fill", "var(--chart-2)")
              .attr("fill-opacity", "0.25")
          }),
          Line({ dataKey: "value" }),
          XAxis(),
          YAxis(),
          ChartTooltip()
        ]
      })
    )
})
