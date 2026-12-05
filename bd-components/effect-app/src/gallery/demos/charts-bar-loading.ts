import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Bar } from "@/components/ui/charts/bar"
import { BarChart } from "@/components/ui/charts/bar-chart"
import { BarChartLoading } from "@/components/ui/charts/bar-chart-loading"
import { BarXAxis } from "@/components/ui/charts/bar-x-axis"
import { Grid } from "@/components/ui/charts/grid"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]
const data = months.map((name, i) => ({ name, value: Math.round(300 + Math.sin(i * 0.9) * 90 + i * 12) }))

const Message = UiSchema.TaggedEnum({ Toggle: {} })

export default Html.component({
  name: "ChartsBarLoadingDemo",
  model: Schema.Struct({ loaded: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ loaded: false }),
  update: { Toggle: ($) => $.evolve({ loaded: !$.model.loaded }) },
  view: (h, model) =>
    h.div.class("flex flex-col gap-4").children(
      h.div.class("flex gap-2").children(
        h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .attr("type", "button")
          .on("click", Message.Toggle())
          .children(model.loaded ? "Unload" : "Load")
      ),
      model.loaded
        ? BarChart(h, {
          key: "charts-bar-loading-chart",
          data,
          children: [Grid({ horizontal: true }), Bar({ dataKey: "value" }), BarXAxis(), ChartTooltip()]
        })
        : BarChartLoading(h, { key: "charts-bar-loading-skeleton" })
    )
})
