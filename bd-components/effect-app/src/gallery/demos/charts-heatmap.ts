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
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis
} from "@/components/ui/charts/heatmap"
import { heatmapColumns } from "../heatmap-data"

// A short reveal, so the page has settled when the first screenshot is taken.
const enterTransition = { type: "tween" as const, duration: 0.4, ease: HEATMAP_DEFAULT_ENTER_EASE }

const datasets = [heatmapColumns(52, 0), heatmapColumns(52, 1)]

const Message = UiSchema.TaggedEnum({ Next: {} })

export default Html.component({
  name: "ChartsHeatmapDemo",
  model: Schema.Struct({ seed: Schema.Number }),
  message: Message
}).make({
  init: () => ({ seed: 0 }),
  update: { Next: ($) => $.evolve({ seed: 1 - $.model.seed }) },
  view: (h, model) =>
    HeatmapInteractionProvider(h, {
      key: "charts-heatmap:interaction",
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
                  .on("click", Message.Next())
                  .children("Next data")
              ),
            HeatmapChart(h, {
              key: "charts-heatmap",
              animationDuration: 900,
              data: datasets[model.seed]!,
              enterTransition,
              interaction,
              children: [HeatmapCells(), HeatmapXAxis(), HeatmapYAxis(), HeatmapTooltip()]
            }),
            HeatmapLegend(h, { interaction })
          )
        })
    })
})
