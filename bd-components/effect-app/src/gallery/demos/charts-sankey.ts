import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { SankeyChart, SankeyLink, SankeyNode, SankeyTooltip } from "@/components/ui/charts/sankey"

const nodes = [
  { name: "Organic", category: "source" as const },
  { name: "Paid", category: "source" as const },
  { name: "Referral", category: "source" as const },
  { name: "Direct", category: "source" as const },
  { name: "Home", category: "landing" as const },
  { name: "Pricing", category: "landing" as const },
  { name: "Blog", category: "landing" as const },
  { name: "Signed up", category: "outcome" as const },
  { name: "Bounced", category: "outcome" as const }
]

const links = (scale: number[]) => [
  { source: 0, target: 4, value: 4200 * scale[0]! },
  { source: 0, target: 6, value: 2600 * scale[1]! },
  { source: 1, target: 4, value: 1800 * scale[2]! },
  { source: 1, target: 5, value: 2400 * scale[3]! },
  { source: 2, target: 5, value: 900 * scale[4]! },
  { source: 2, target: 6, value: 700 * scale[5]! },
  { source: 3, target: 4, value: 1500 * scale[6]! },
  { source: 3, target: 5, value: 600 * scale[7]! },
  { source: 4, target: 7, value: 3100 * scale[8]! },
  { source: 4, target: 8, value: 4400 * scale[9]! },
  { source: 5, target: 7, value: 2500 * scale[10]! },
  { source: 5, target: 8, value: 1400 * scale[11]! },
  { source: 6, target: 7, value: 700 * scale[12]! },
  { source: 6, target: 8, value: 2600 * scale[13]! }
]

const datasets = {
  base: { nodes, links: links([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]) },
  shuffle: { nodes, links: links([0.6, 1.4, 1.2, 0.8, 1.5, 0.7, 1.1, 0.9, 1.3, 0.8, 0.7, 1.2, 1.6, 0.9]) }
}

type Key = keyof typeof datasets

const buttons: Array<[Key, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"]
]

const Message = UiSchema.TaggedEnum({ Selected: { key: Schema.String } })

export default Html.component({
  name: "ChartsSankeyDemo",
  model: Schema.Struct({ key: Schema.String }),
  message: Message
}).make({
  init: () => ({ key: "base" }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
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
      SankeyChart(h, {
        key: "charts-sankey",
        data: datasets[model.key as Key],
        children: [SankeyLink(), SankeyNode(), SankeyTooltip()]
      })
    )
})
