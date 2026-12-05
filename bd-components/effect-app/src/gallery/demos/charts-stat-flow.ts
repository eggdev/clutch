import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChartStatFlow } from "@/components/ui/charts/chart-stat-flow"

const datasets = {
  base: { revenue: 128400, visitors: 48200, rating: 4.6 },
  shuffle: { revenue: 93150, visitors: 1250000, rating: 3.8 }
}
type Key = keyof typeof datasets

const Message = UiSchema.TaggedEnum({ Selected: { key: Schema.String } })

export default Html.component({
  name: "ChartsStatFlowDemo",
  model: Schema.Struct({ key: Schema.String }),
  message: Message
}).make({
  init: () => ({ key: "base" }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) => {
    const v = datasets[model.key as Key]
    return h.div.class("flex flex-col gap-6").children(
      h.div.class("flex gap-2").children(
        (["base", "shuffle"] as const).map((id) =>
          h.button
            .class("rounded-md border border-border px-3 py-1 text-sm")
            .key(id)
            .attr("type", "button")
            .on("click", Message.Selected({ key: id }))
            .children(id === "base" ? "Base" : "Shuffle")
        )
      ),
      h.div.class("flex items-start gap-10").children(
        h.div
          .class("flex w-40 flex-col items-center")
          .children(
            ChartStatFlow(h, {
              formatOptions: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
              label: "Revenue",
              value: v.revenue
            })
          ),
        h.div
          .class("flex w-40 flex-col items-center")
          .children(
            ChartStatFlow(h, {
              formatOptions: { notation: "compact", maximumFractionDigits: 1 },
              label: "Visitors",
              value: v.visitors,
              valueClassName: "text-4xl font-bold"
            })
          ),
        h.div
          .class("flex w-40 flex-col items-center")
          .children(
            ChartStatFlow(h, {
              formatOptions: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
              icon: h.span.class("text-lg").children("★"),
              label: "Rating",
              suffix: "/5",
              value: v.rating
            })
          )
      )
    )
  }
})
