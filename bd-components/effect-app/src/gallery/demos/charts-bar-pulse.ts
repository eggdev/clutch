import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Bar } from "@/components/ui/charts/bar"
import { BarChart } from "@/components/ui/charts/bar-chart"
import { BarDepthBack, BarDepthFront, BarDepthProvider, BarPulse } from "@/components/ui/charts/bar-depth"
import { BarXAxis } from "@/components/ui/charts/bar-x-axis"
import { Grid } from "@/components/ui/charts/grid"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]
const data = [180, 240, 120, 320, 410, 90, 280, 360].map((value, i) => ({ name: months[i]!, value }))

const Message = UiSchema.TaggedEnum({ Toggled: {} })

// The sweep loops from the moment the pulse is switched on, so the steps snap at
// fixed offsets after the click. It starts paused and `Pause` stops it again.
export default Html.component({
  name: "ChartsBarPulseDemo",
  model: Schema.Struct({ running: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ running: false }),
  update: {
    Toggled: ($) => $.evolve({ running: !$.model.running })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      Button(h, { size: "sm", variant: "outline", className: "w-fit" })
        .on("click", Message.Toggled())
        .children(model.running ? "Pause pulse" : "Run pulse"),
      BarDepthProvider({ minBarHeight: 6 }, () =>
        BarChart(h, {
          key: "charts-bar-pulse",
          data,
          children: [
            Grid({ horizontal: true }),
            BarDepthBack({ dataKey: "value" }),
            Bar({ dataKey: "value", minBarHeight: 6, perspective: true }),
            BarDepthFront({ dataKey: "value" }),
            BarPulse({ dataKey: "value", activeIndex: 4, pulsePaused: !model.running }),
            BarXAxis()
          ]
        }))
    )
})
