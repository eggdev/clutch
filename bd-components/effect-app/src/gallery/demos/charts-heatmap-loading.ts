import "../fixed-random"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import {
  HEATMAP_DEFAULT_ENTER_EASE,
  HeatmapCells,
  HeatmapChart,
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis
} from "@/components/ui/charts/heatmap"
import { heatmapColumns } from "../heatmap-data"

// A short reveal, so each step has settled by its screenshot.
const enterTransition = { type: "tween" as const, duration: 0.4, ease: HEATMAP_DEFAULT_ENTER_EASE }

const data = heatmapColumns(52, 0)

const Message = UiSchema.TaggedEnum({ Set: { status: Schema.String } })

const buttons: Array<[string, string]> = [
  ["ready", "Ready"],
  ["loading", "Loading"]
]

export default Html.component({
  name: "ChartsHeatmapLoadingDemo",
  model: Schema.Struct({ status: Schema.String }),
  message: Message
}).make({
  init: () => ({ status: "loading" }),
  update: { Set: ($, { status }) => $.evolve({ status }) },
  view: (h, model) =>
    h.div.class("flex flex-col gap-3").children(
      h.div.class("flex gap-2").children(
        buttons.map(([id, label]) =>
          h.button
            .class("rounded-md border border-border px-3 py-1 text-sm")
            .key(id)
            .attr("type", "button")
            .on("click", Message.Set({ status: id }))
            .children(label)
        )
      ),
      HeatmapChart(h, {
        key: "charts-heatmap-loading",
        animationDuration: 900,
        data,
        enterTransition,
        loadingLabel: "Loading",
        status: model.status === "ready" ? "ready" : "loading",
        children: [HeatmapCells(), HeatmapXAxis(), HeatmapYAxis(), HeatmapTooltip()]
      })
    )
})
