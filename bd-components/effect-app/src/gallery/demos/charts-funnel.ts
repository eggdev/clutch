import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { FunnelChart, type FunnelStage } from "@/components/ui/charts/funnel-chart"
import { PatternLines } from "@/components/ui/charts/visx-pattern"

const datasets: Record<string, FunnelStage[]> = {
  base: [
    { label: "Visits", value: 12000 },
    { label: "Signups", value: 7400 },
    { label: "Trials", value: 4100 },
    { label: "Paid", value: 1900 },
    { label: "Renewed", value: 1100 }
  ],
  shuffle: [
    { label: "Visits", value: 9000 },
    { label: "Signups", value: 3200 },
    { label: "Trials", value: 2600 },
    { label: "Paid", value: 800 },
    { label: "Renewed", value: 300 }
  ]
}

const gradientStages: FunnelStage[] = [
  {
    label: "Leads",
    value: 800,
    gradient: [
      { offset: "0%", color: "#8B5CF6" },
      { offset: "100%", color: "#3B82F6" }
    ]
  },
  { label: "Calls", value: 520, color: "var(--chart-2)" },
  { label: "Offers", value: 300, color: "var(--chart-3)" },
  { label: "Won", value: 140, displayValue: "140 deals" }
]

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) }
})

export default Html.component({
  name: "ChartsFunnelDemo",
  model: Schema.Struct({ key: Schema.String, hovered: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ key: "base", hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index })
  },
  view: (h, model) => {
    const data = datasets[model.key] as FunnelStage[]
    return h.div.class("flex flex-col gap-6").children(
      h.div.class("flex gap-2").children(
        (["base", "shuffle"] as const).map((id) =>
          h.button
            .class("rounded-md border border-border px-3 py-1 text-sm")
            .key(id)
            .attr("type", "button")
            .on("click", Message.Selected({ key: id }))
            .children(id === "base" ? "Base" : "Shuffle")
        )
      ),
      h.div.class("flex items-start gap-10").children(
        h.div.class("flex w-[520px] flex-col gap-8").children(
          FunnelChart(h, {
            key: "charts-funnel-main",
            data,
            hoveredIndex: model.hovered,
            onHoverChange: (index) => Message.Hovered({ index })
          }),
          FunnelChart(h, {
            key: "charts-funnel-gradient",
            data: gradientStages,
            edges: "straight",
            grid: true,
            labelAlign: "start",
            labelLayout: "grouped",
            renderPattern: (ph, id, color) =>
              PatternLines(ph, {
                height: 6,
                id,
                orientation: ["diagonal"],
                stroke: color,
                strokeWidth: 1,
                width: 6
              })
          })
        ),
        h.div.class("w-[200px]").children(
          FunnelChart(h, {
            key: "charts-funnel-vertical",
            data,
            edges: "straight",
            gap: 8,
            labelLayout: "grouped",
            orientation: "vertical",
            showPercentage: false
          })
        )
      )
    )
  }
})
