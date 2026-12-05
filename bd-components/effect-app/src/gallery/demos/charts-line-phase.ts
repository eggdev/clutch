import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import type { ChartPhase } from "@/components/ui/charts/chart-phase"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  value: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14)
}))

const Message = UiSchema.TaggedEnum({
  Toggled: {},
  PhaseChanged: { phase: Schema.String },
  PulseCycle: {}
})

export default Html.component({
  name: "ChartsLinePhaseDemo",
  model: Schema.Struct({ status: Schema.String, phase: Schema.String, cycles: Schema.Number }),
  message: Message
}).make({
  init: () => ({ status: "ready", phase: "none", cycles: 0 }),
  update: {
    Toggled: ($) => $.evolve({ status: $.model.status === "ready" ? "loading" : "ready" }),
    PhaseChanged: ($, { phase }) => $.evolve({ phase }),
    PulseCycle: ($) => $.evolve({ cycles: $.model.cycles + 1 })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      h.div.class("flex items-center gap-2").children(
        h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .attr("type", "button")
          .on("click", Message.Toggled())
          .children(model.status === "ready" ? "Load" : "Finish"),
        h.span.class("text-sm text-muted-foreground").children(`phase ${model.phase}, pulse cycles ${model.cycles}`)
      ),
      LineChart(h, {
        key: "charts-line-phase",
        data,
        status: model.status as "loading" | "ready",
        onPhaseChange: (phase: ChartPhase) => Message.PhaseChanged({ phase }),
        children: [
          Grid({ horizontal: true }),
          Line({ dataKey: "value", onLoadingPulseCycleComplete: () => Message.PulseCycle() }),
          XAxis(),
          YAxis()
        ]
      })
    )
})
