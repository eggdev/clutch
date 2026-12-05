import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { PieCenter } from "@/components/ui/charts/pie-center"
import { PieCenterShell } from "@/components/ui/charts/pie-center-shell"
import { PieChart } from "@/components/ui/charts/pie-chart"
import { PieSlice } from "@/components/ui/charts/pie-slice"

const datasets = {
  base: [
    { label: "Rent", value: 620 },
    { label: "Fees", value: 240 },
    { label: "Parking", value: 140 },
    { label: "Other", value: 80 }
  ],
  shuffle: [
    { label: "Rent", value: 380 },
    { label: "Fees", value: 410 },
    { label: "Parking", value: 90 },
    { label: "Other", value: 200 }
  ]
}
type Key = keyof typeof datasets

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) }
})

export default Html.component({
  name: "ChartsPieCenterDemo",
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
    const total = data.reduce((sum, d) => sum + d.value, 0)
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
        PieChart(h, {
          key: "charts-pie-center-donut",
          cornerRadius: 4,
          data,
          hoveredIndex: model.hovered,
          innerRadius: 70,
          onHoverChange: (index) => Message.Hovered({ index }),
          padAngle: 0.02,
          size: 240,
          children: [
            ...data.map((_, i) => PieSlice({ index: i })),
            PieCenter({
              children: (ch, { value, label, isHovered }) =>
                ch.div
                  .class("flex flex-col items-center gap-1")
                  .children(
                    ch.span.class("text-muted-foreground text-xs").children(label),
                    ch.span.class(isHovered ? "font-bold text-xl" : "text-xl").children(`$${value}`)
                  )
            })
          ]
        }),
        h.div
          .class("flex h-[200px] w-[200px] items-center justify-center rounded-md border border-border")
          .children(
            PieCenterShell(h, {
              key: "charts-pie-center-shell",
              centerValue: total,
              contextSize: 200,
              defaultLabel: "Revenue",
              innerRadiusPx: 70,
              prefix: "$"
            })
          ),
        h.div
          .class("flex h-[200px] w-[200px] items-center justify-center rounded-md border border-border")
          .children(
            PieCenterShell(h, {
              key: "charts-pie-center-shell-static",
              animateEntrance: false,
              centerValue: total,
              contextSize: 200,
              defaultLabel: "Collected",
              innerRadiusPx: 70,
              suffix: " USD"
            })
          )
      )
    )
  }
})
