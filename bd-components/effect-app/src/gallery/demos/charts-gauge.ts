import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Gauge } from "@/components/ui/charts/gauge"

const values = { base: 72, low: 28, high: 91 }
type Key = keyof typeof values
const labels: Record<Key, string> = { base: "Base", low: "Low", high: "High" }

const Message = UiSchema.TaggedEnum({ Selected: { key: Schema.String } })

export default Html.component({
  name: "ChartsGaugeDemo",
  model: Schema.Struct({ key: Schema.String }),
  message: Message
}).make({
  init: () => ({ key: "base" }),
  update: { Selected: ($, { key }) => $.evolve({ key }) },
  view: (h, model) => {
    const value = values[model.key as Key]
    return h.div.class("flex flex-col gap-6").children(
      h.div.class("flex gap-2").children(
        (Object.keys(values) as Key[]).map((id) =>
          h.button
            .class("rounded-md border border-border px-3 py-1 text-sm")
            .key(id)
            .attr("type", "button")
            .on("click", Message.Selected({ key: id }))
            .children(labels[id])
        )
      ),
      h.div.class("flex items-start gap-10").children(
        h.div
          .class("w-80")
          .children(Gauge(h, { key: "charts-gauge-arc", centerValue: value, defaultLabel: "Score", suffix: "%", value })),
        Gauge(h, {
          key: "charts-gauge-half",
          centerValue: value,
          defaultLabel: "Load",
          endAngle: 360,
          height: 190,
          notchCornerRadius: 2,
          startAngle: 180,
          totalNotches: 30,
          uniformWidth: true,
          useGradient: true,
          value,
          width: 260
        })
      ),
      h.div.class("flex w-[420px] flex-col gap-6").children(
        Gauge(h, {
          key: "charts-gauge-linear-top",
          centerValue: value,
          defaultLabel: "Progress",
          labelAlign: "start",
          labelPlacement: "top",
          orientation: "linear",
          suffix: "%",
          value
        }),
        Gauge(h, {
          key: "charts-gauge-linear-right",
          centerValue: value,
          defaultLabel: "Capacity",
          labelAlign: "end",
          labelPlacement: "right",
          notchCornerRadius: 2,
          orientation: "linear",
          totalNotches: 24,
          uniformWidth: false,
          useGradient: true,
          value,
          width: 420
        })
      )
    )
  }
})
