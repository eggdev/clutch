import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Band } from "@/components/ui/charts/band"
import { withBollingerBands } from "@/components/ui/charts/bollinger"
import { Button } from "@/components/ui/button"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const prices = (scale: number, phase: number) =>
  withBollingerBands(
    Array.from({ length: 48 }, (_, i) => ({
      date: new Date(2025, 0, 1 + i),
      price: Math.round((100 + Math.sin(i * 0.35 + phase) * 14 + Math.sin(i * 1.7) * 5 + i * 0.4) * scale * 10) / 10
    })),
    { dataKey: "price", period: 10, minPeriods: 1 }
  )

const datasets = [prices(1, 0), prices(1.6, 2.2)]

const Message = UiSchema.TaggedEnum({ ChangedData: {} })

export default Html.component({
  name: "ChartsLineBollingerDemo",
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
        key: "charts-line-bollinger",
        data: datasets[model.dataset] as never,
        children: [
          Grid({ horizontal: true }),
          Band({ upperKey: "priceUpper", lowerKey: "priceLower", label: "Bollinger", fillOpacity: 0.18 }),
          Line({ dataKey: "priceSma", stroke: "var(--chart-2)", strokeWidth: 1.5 }),
          Line({ dataKey: "price" }),
          XAxis(),
          YAxis(),
          ChartTooltip()
        ]
      }),
      Button(h, { size: "sm", variant: "outline", className: "w-fit" }).on("click", Message.ChangedData()).children("Change data")
    )
})
