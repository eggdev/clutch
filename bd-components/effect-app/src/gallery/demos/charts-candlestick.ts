import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Candlestick } from "@/components/ui/charts/candlestick"
import { CandlestickChart, type OHLCDataPoint } from "@/components/ui/charts/candlestick-chart"
import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { Grid } from "@/components/ui/charts/grid"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const make = (phase: number): OHLCDataPoint[] => {
  let price = 100
  return Array.from({ length: 24 }, (_, i) => {
    const open = price
    const close = open + Math.sin(i * 1.3 + phase) * 6 + Math.cos(i * 0.7) * 3
    const high = Math.max(open, close) + 2 + Math.abs(Math.sin(i * 2.1 + phase)) * 3
    const low = Math.min(open, close) - 2 - Math.abs(Math.cos(i * 1.7 + phase)) * 3
    price = close
    const r = (n: number) => Math.round(n * 100) / 100
    return { date: new Date(2025, 0, 1 + i), open: r(open), high: r(high), low: r(low), close: r(close) }
  })
}

const datasets = { base: make(0), shuffle: make(2.4) }
type Key = keyof typeof datasets

const legendItems = [
  { label: "Up", value: 14, color: "var(--chart-positive, var(--chart-2))" },
  { label: "Down", value: 10, color: "var(--chart-negative, var(--destructive))" }
]

const buttons: Array<[string, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["replay", "Replay"]
]

const Message = UiSchema.TaggedEnum({
  Selected: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Number) }
})

export default Html.component({
  name: "ChartsCandlestickDemo",
  model: Schema.Struct({ key: Schema.String, replay: Schema.Number, hovered: Schema.NullOr(Schema.Number) }),
  message: Message
}).make({
  init: () => ({ key: "base", replay: 0, hovered: null }),
  update: {
    Selected: ($, { key }) => key === "replay" ? $.evolve({ replay: $.model.replay + 1 }) : $.evolve({ key }),
    Hovered: ($, { index }) => $.evolve({ hovered: index })
  },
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
      CandlestickChart(h, {
        key: "charts-candlestick",
        data: datasets[model.key as Key],
        revealSignature: String(model.replay),
        legendHoveredIndex: model.hovered,
        children: [Grid({ horizontal: true }), Candlestick(), XAxis(), YAxis(), ChartTooltip()]
      }),
      ChartLegend(h, {
        items: legendItems,
        hoveredIndex: model.hovered,
        onHover: (index) => Message.Hovered({ index }),
        className: "w-64"
      })
    )
})
