import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { FIXED_BASE, setClockTicks } from "../live-line-clock"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { LiveLine } from "@/components/ui/charts/live-line"
import { LiveLineChart } from "@/components/ui/charts/live-line-chart"
import { LiveXAxis } from "@/components/ui/charts/live-x-axis"
import { LiveYAxis } from "@/components/ui/charts/live-y-axis"

const BASE_SEC = FIXED_BASE / 1000
const wave = (i: number) => 100 + 8 * Math.sin(i * 0.35) + 3 * Math.sin(i * 1.7)

/** One point a second from 40s before the clock's start up to `ticks`; a burst adds a spike to its second. */
const series = (ticks: number, spikes: ReadonlyArray<number>) =>
  Array.from({ length: ticks + 41 }, (_, k) => {
    const i = k - 40
    return { time: BASE_SEC + i, value: wave(i) + (spikes.includes(i) ? 30 : 0) }
  })

const Message = UiSchema.TaggedEnum({ Tick: {}, Burst: {}, Toggled: {} })

export default Html.component({
  name: "ChartsLiveLineDemo",
  model: Schema.Struct({ ticks: Schema.Number, spikes: Schema.Array(Schema.Number), paused: Schema.Boolean }),
  message: Message
}).make({
  init: () => ({ ticks: 0, spikes: [], paused: false }),
  update: {
    Tick: ($) => $.evolve({ ticks: $.model.ticks + 1 }),
    Burst: ($) => $.evolve({ ticks: $.model.ticks + 1, spikes: [...$.model.spikes, $.model.ticks + 1] }),
    Toggled: ($) => $.evolve({ paused: !$.model.paused })
  },
  view: (h, model) => {
    setClockTicks(model.ticks)
    const data = series(model.ticks, model.spikes)
    const button = (label: string, message: unknown) =>
      h.button
        .class("rounded-md border border-border px-3 py-1 text-sm")
        .key(label)
        .attr("type", "button")
        .on("click", message as never)
        .children(label)
    return h.div.class("flex flex-col gap-4").children(
      h.div.class("flex gap-2").children(
        button("Tick", Message.Tick()),
        button("Burst", Message.Burst()),
        button(model.paused ? "Resume" : "Pause", Message.Toggled())
      ),
      LiveLineChart(h, {
        key: "charts-live-line",
        data,
        value: data.at(-1)?.value ?? 0,
        paused: model.paused,
        lerpSpeed: 0.3,
        children: [
          Grid({ horizontal: true }),
          LiveLine({ dataKey: "value", pulse: false, formatValue: (v) => v.toFixed(1) }),
          LiveXAxis(),
          LiveYAxis({ formatValue: (v) => v.toFixed(0) }),
          ChartTooltip({ showDatePill: false })
        ]
      })
    )
  }
})
