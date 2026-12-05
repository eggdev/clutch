import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Bar } from "@/components/ui/charts/bar"
import { BarChart } from "@/components/ui/charts/bar-chart"
import { BarDepthBack, BarDepthFront, BarDepthProvider, BarPulse } from "@/components/ui/charts/bar-depth"
import { BarXAxis } from "@/components/ui/charts/bar-x-axis"
import { Grid } from "@/components/ui/charts/grid"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]
const single = [180, 240, 0, 320, 410, -90, 280, 360].map((value, i) => ({ name: months[i]!, value }))
const stacked = [180, 240, 0, 320, 410, 150, 280, 360].map((total, i) => ({
  name: months[i]!,
  a: Math.round(total * 0.6),
  b: total - Math.round(total * 0.6),
  total
}))

const buttons: Array<[string, string]> = [
  ["single", "Single"],
  ["stacked", "Stacked"],
  ["replay", "Replay"]
]

const Message = UiSchema.TaggedEnum({ Selected: { key: Schema.String } })

const segments = (d: Record<string, unknown>) => [
  { value: d.a as number, color: "var(--chart-line-primary, var(--chart-1))" },
  { value: d.b as number, color: "var(--chart-2)" }
]

export default Html.component({
  name: "ChartsBarDepthDemo",
  model: Schema.Struct({ key: Schema.String, replay: Schema.Number }),
  message: Message
}).make({
  init: () => ({ key: "single", replay: 0 }),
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
      model.key === "stacked"
        ? BarDepthProvider({ segmentsAccessor: segments, minBarHeight: 6 }, () =>
          BarChart(h, {
            key: "charts-bar-depth",
            data: stacked,
            stacked: true,
            revealSignature: String(model.replay),
            children: [
              Grid({ horizontal: true }),
              BarDepthBack({ dataKey: "total" }),
              Bar({ dataKey: "a", fill: "var(--chart-line-primary, var(--chart-1))", perspective: true, minBarHeight: 6 }),
              Bar({ dataKey: "b", fill: "var(--chart-2)", perspective: true, minBarHeight: 6 }),
              BarDepthFront({ dataKey: "total" }),
              BarXAxis(),
              ChartTooltip()
            ]
          }))
        : BarDepthProvider({ minBarHeight: 6 }, () =>
          BarChart(h, {
            key: "charts-bar-depth",
            data: single,
            revealSignature: String(model.replay),
            children: [
              Grid({ horizontal: true }),
              BarDepthBack({ dataKey: "value" }),
              Bar({ dataKey: "value", perspective: true, minBarHeight: 6 }),
              BarDepthFront({ dataKey: "value" }),
              BarPulse({ dataKey: "value", activeIndex: 4, pulsePaused: true }),
              BarXAxis(),
              ChartTooltip()
            ]
          }))
    )
})
