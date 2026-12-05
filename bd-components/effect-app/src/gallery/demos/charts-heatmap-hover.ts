import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import {
  HeatmapCells,
  HEATMAP_DEFAULT_ENTER_EASE,
  HeatmapChart,
  HeatmapInteractionBoundary,
  HeatmapInteractionProvider,
  HeatmapLegend,
  HeatmapSeparator,
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis
} from "@/components/ui/charts/heatmap"
import { heatmapColumns } from "../heatmap-data"

// A short reveal, so the page has settled when the first screenshot is taken.
const enterTransition = { type: "tween" as const, duration: 0.4, ease: HEATMAP_DEFAULT_ENTER_EASE }

const data = heatmapColumns(52, 0)

const Message = UiSchema.TaggedEnum({ ToggleQuarters: {} })

export default Html.component({
  name: "ChartsHeatmapHoverDemo",
  model: Schema.Struct({ quarters: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ quarters: false }),
  update: { ToggleQuarters: ($) => $.evolve({ quarters: !$.model.quarters }) },
  view: (h, model) =>
    HeatmapInteractionProvider(h, {
      key: "charts-heatmap-hover:interaction",
      view: (interaction) =>
        HeatmapInteractionBoundary(h, {
          interaction,
          children: h.div.class("flex flex-col gap-3").children(
            h.div
              .class("flex gap-2")
              .children(
                h.button
                  .class("rounded-md border border-border px-3 py-1 text-sm")
                  .attr("type", "button")
                  .on("click", Message.ToggleQuarters())
                  .children("Toggle quarters")
              ),
            HeatmapChart(h, {
              key: "charts-heatmap-hover",
              animationDuration: 900,
              data,
              enterTransition,
              interaction,
              children: [
                HeatmapCells({ activeScale: 1.6, inactiveOpacity: 0.35, inactiveScale: 0.8 }),
                model.quarters
                  ? HeatmapSeparator({ groupBy: "quarter", labelOffset: 2, showLabels: true, spacing: 10 })
                  : HeatmapSeparator({ every: 4, spacing: 6, strokeStyle: "dashed" }),
                HeatmapXAxis(),
                HeatmapYAxis(),
                HeatmapTooltip()
              ]
            }),
            HeatmapLegend(h, { interaction })
          )
        })
    })
})
