import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { Ring } from "@/components/ui/charts/ring"
import { RingCenter } from "@/components/ui/charts/ring-center"
import { RingChart } from "@/components/ui/charts/ring-chart"

const datasets = {
  base: [
    { label: "Move", value: 420, maxValue: 600 },
    { label: "Exercise", value: 24, maxValue: 30 },
    { label: "Stand", value: 9, maxValue: 12 }
  ],
  shuffle: [
    { label: "Move", value: 180, maxValue: 600 },
    { label: "Exercise", value: 12, maxValue: 30 },
    { label: "Stand", value: 11, maxValue: 12 }
  ]
}
type Key = keyof typeof datasets

const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"]

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) }
})

export default Html.component({
  name: "ChartsRingDemo",
  model: Schema.Struct({ key: Schema.String, hovered: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ key: "base", hovered: null }),
  update: {
    Selected: ($, { key }) => $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index })
  },
  view: (h, model) => {
    const data = datasets[model.key as Key]
    const items = data.map((d, i) => ({ label: d.label, value: d.value, color: colors[i] as string }))
    const onHoverChange = (index: number | null) => Message.Hovered({ index })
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
      h.div.class("flex items-center gap-10").children(
        RingChart(h, {
          key: "charts-ring-large",
          baseInnerRadius: 60,
          data,
          hoveredIndex: model.hovered,
          onHoverChange,
          size: 260,
          children: [...data.map((d, i) => Ring({ index: i })), RingCenter({ defaultLabel: "Total" })]
        }),
        RingChart(h, {
          key: "charts-ring-butt",
          baseInnerRadius: 30,
          data,
          hoveredIndex: model.hovered,
          onHoverChange,
          ringGap: 4,
          size: 160,
          strokeWidth: 10,
          children: data.map((d, i) => Ring({ index: i, lineCap: "butt", showGlow: false }))
        }),
        RingChart(h, {
          key: "charts-ring-static",
          baseInnerRadius: 24,
          data,
          hoveredIndex: model.hovered,
          onHoverChange,
          ringGap: 4,
          size: 120,
          strokeWidth: 8,
          children: data.map((d, i) => Ring({ animate: false, index: i }))
        }),
        ChartLegend(h, {
          items,
          hoveredIndex: model.hovered,
          onHover: onHoverChange,
          className: "w-48"
        })
      )
    )
  }
})
