import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { ComposedChart } from "@/components/ui/charts/composed-chart"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { SeriesBar } from "@/components/ui/charts/series-bar"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 10 }, (_, i) => ({
  date: new Date(2025, i, 1),
  desktop: Math.round(300 + Math.sin(i * 0.8) * 90 + i * 14),
  mobile: Math.round(180 + Math.cos(i * 0.6) * 60 + i * 8),
  trend: Math.round(260 + i * 22)
}))

const legendItems = [
  { label: "Desktop", value: 2840, color: "var(--chart-line-primary, var(--chart-1))" },
  { label: "Mobile", value: 1760, color: "var(--chart-2)" },
  { label: "Trend", value: 1200, color: "var(--chart-3)" }
]

const buttons: Array<[string, string]> = [
  ["grouped", "Grouped"],
  ["stacked", "Stacked"],
  ["replay", "Replay"]
]

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) }
})

export default Html.component({
  name: "ChartsComposedDemo",
  model: Schema.Struct({ key: Schema.String, replay: Schema.Number, hovered: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ key: "grouped", replay: 0, hovered: null }),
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
      ComposedChart(h, {
        key: "charts-composed",
        data,
        stacked: model.key === "stacked",
        stackGap: 2,
        revealSignature: String(model.replay),
        legendHoveredIndex: model.hovered,
        children: [
          Grid({ horizontal: true }),
          SeriesBar({ dataKey: "desktop" }),
          SeriesBar({ dataKey: "mobile", fill: "var(--chart-2)" }),
          Line({ dataKey: "trend", stroke: "var(--chart-3)" }),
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
