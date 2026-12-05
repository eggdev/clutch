import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import {
  ChoroplethChart,
  ChoroplethFeatureComponent,
  ChoroplethGraticule,
  ChoroplethTooltip,
  defaultChoroplethColors
} from "@/components/ui/charts/choropleth"
import { type RegionProperties, worldRegions } from "../choropleth-data"

// Two data sets over the same local map: `value` and `next` of each region.
const datasets = [0, 1].map((i) => ({
  ...worldRegions,
  features: worldRegions.features.map((feature) => ({
    ...feature,
    properties: { ...feature.properties, value: i === 0 ? feature.properties.value : feature.properties.next }
  }))
}))

const bucketColor = (value: number) =>
  defaultChoroplethColors[Math.min(defaultChoroplethColors.length - 1, Math.floor(value / 90))] as string

const Message = UiSchema.TaggedEnum({ Next: {}, Replay: {} })

export default Html.component({
  name: "ChartsChoroplethDemo",
  model: Schema.Struct({ set: Schema.Number, replays: Schema.Number }),
  message: Message
}).make({
  init: () => ({ set: 0, replays: 0 }),
  update: {
    Next: ($) => $.evolve({ set: 1 - $.model.set }),
    Replay: ($) => $.evolve({ replays: $.model.replays + 1 })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-3").style({ width: "880px" }).children(
      h.div.class("flex gap-2").children(
        h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .key("next")
          .attr("type", "button")
          .on("click", Message.Next())
          .children("Next data"),
        h.button
          .class("rounded-md border border-border px-3 py-1 text-sm")
          .key("replay")
          .attr("type", "button")
          .on("click", Message.Replay())
          .children("Replay")
      ),
      ChoroplethChart(h, {
        key: "charts-choropleth",
        data: datasets[model.set] as never,
        revealSignature: String(model.replays),
        zoomEnabled: true,
        children: [
          ChoroplethGraticule(),
          ChoroplethFeatureComponent({
            getFeatureColor: (feature) => bucketColor((feature.properties as RegionProperties).value)
          }),
          ChoroplethTooltip({
            getFeatureValue: (feature) => (feature.properties as RegionProperties).value,
            valueLabel: "Value"
          })
        ]
      })
    )
})
