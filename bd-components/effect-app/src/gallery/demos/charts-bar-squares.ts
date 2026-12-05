import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { BarChart } from "@/components/ui/charts/bar-chart"
import { BarColumnTrack, BarSquares } from "@/components/ui/charts/bar-squares"
import { BarXAxis } from "@/components/ui/charts/bar-x-axis"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]
const make = (base: number, amp: number, phase: number) =>
  months.map((name, i) => ({
    name,
    desktop: Math.round(base + Math.sin(i * 0.9 + phase) * amp + i * 12),
    mobile: Math.round(base * 0.6 + Math.cos(i * 0.7 + phase) * amp * 0.6 + i * 6)
  }))
const datasets = { base: make(300, 90, 0), shuffle: make(260, 120, 2) }
type Key = keyof typeof datasets

const buttons: Array<[string, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["replay", "Replay"]
]

const Message = UiSchema.TaggedEnum({ Selected: { key: Schema.String } })

export default Html.component({
  name: "ChartsBarSquaresDemo",
  model: Schema.Struct({ key: Schema.String, replay: Schema.Number }),
  message: Message
}).make({
  init: () => ({ key: "base", replay: 0 }),
  update: {
    Selected: ($, { key }) => key === "replay" ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key })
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
      BarChart(h, {
        key: "charts-bar-squares",
        data: datasets[model.key as Key],
        squareSnap: { squareGap: 3, groupGap: 4 },
        revealSignature: String(model.replay),
        children: [
          BarColumnTrack({ squareGap: 3, groupGap: 4 }),
          BarSquares({
            dataKey: "desktop",
            squareGap: 3,
            groupGap: 4,
            useGradient: true,
            gradientStops: [
              { offset: 0, color: "var(--chart-2)" },
              { offset: 1, color: "var(--chart-line-primary, var(--chart-1))" }
            ]
          }),
          BarSquares({ dataKey: "mobile", fill: "var(--chart-2)", squareGap: 3, groupGap: 4 }),
          BarXAxis(),
          ChartTooltip()
        ]
      })
    )
})
