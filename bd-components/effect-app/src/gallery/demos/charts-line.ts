import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
  cost: Math.round(520 + Math.cos(i * 0.5) * 140 + i * 8)
}))

const legendItems = [
  { label: "Revenue", value: 1240, color: "var(--chart-line-primary, var(--chart-1))" },
  { label: "Cost", value: 760, color: "var(--chart-2)" }
]

const Message = UiSchema.TaggedEnum({ Hovered: { index: Schema.NullOr(Schema.Number) } })

export default Html.component({
  name: "ChartsLineDemo",
  model: Schema.Struct({ hovered: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ hovered: null }),
  update: {
    Hovered: ($, { index }) => $.evolve({ hovered: index })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      LineChart(h, {
        key: "charts-line",
        data,
        legendHoveredIndex: model.hovered,
        children: [
          Grid({ horizontal: true }),
          Line({ dataKey: "revenue" }),
          Line({ dataKey: "cost", stroke: "var(--chart-2)" }),
          XAxis(),
          YAxis(),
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
