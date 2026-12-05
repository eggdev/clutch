import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Area } from "@/components/ui/charts/area"
import { AreaChart } from "@/components/ui/charts/area-chart"
import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { Grid } from "@/components/ui/charts/grid"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  visitors: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
  signups: Math.round(420 + Math.cos(i * 0.5) * 120 + i * 9)
}))

const legendItems = [
  { label: "Visitors", value: 1240, color: "var(--chart-line-primary, var(--chart-1))" },
  { label: "Signups", value: 640, color: "var(--chart-2)" }
]

const Message = UiSchema.TaggedEnum({ Hovered: { index: Schema.NullOr(Schema.Number) } })

export default Html.component({
  name: "ChartsAreaDemo",
  model: Schema.Struct({ hovered: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ hovered: null }),
  update: {
    Hovered: ($, { index }) => $.evolve({ hovered: index })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      AreaChart(h, {
        key: "charts-area",
        data,
        legendHoveredIndex: model.hovered,
        children: [
          Grid({ horizontal: true }),
          Area({ dataKey: "visitors" }),
          Area({ dataKey: "signups", fill: "var(--chart-2)" }),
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
