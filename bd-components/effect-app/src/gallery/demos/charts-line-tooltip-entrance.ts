import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { TooltipBox } from "@/components/ui/charts/tooltip/tooltip-box"
import { XAxis } from "@/components/ui/charts/x-axis"
import type { ChartChild } from "@/components/ui/charts/chart-context"
import { stateless } from "../demo"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  value: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14)
}))

/** A custom tooltip: a `TooltipBox` with no entrance, so it shows and hides without a fade. */
const StaticTooltip = (animate: boolean): ChartChild => ({
  kind: "StaticTooltip",
  layer: "post",
  overlay: (h, ctx) => {
    const { tooltipData, anchor, width, height, margin, boxFlip } = ctx
    const x = (tooltipData?.x ?? 0) + margin.left
    const y = (tooltipData?.yPositions.value ?? 0) + margin.top
    const anchorX = (anchor?.x ?? 0) + margin.left
    const anchorY = (anchor?.yPositions.value ?? 0) + margin.top
    return TooltipBox(h, {
      animate,
      anchorX,
      anchorY,
      containerHeight: height,
      containerWidth: width,
      entrance: false,
      flip: boxFlip,
      visible: tooltipData !== null,
      x,
      y,
      children: h.div.class("px-3 py-2 text-sm").children(`value ${String(tooltipData?.point.value ?? "")}`) as never
    })
  }
})

export default stateless("ChartsLineTooltipEntranceDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    LineChart(h, {
      key: "charts-tooltip-entrance-animate",
      aspectRatio: "3 / 1",
      data,
      children: [Grid({ horizontal: true }), Line({ dataKey: "value" }), XAxis(), StaticTooltip(true)]
    }) as never,
    LineChart(h, {
      key: "charts-tooltip-entrance-static",
      aspectRatio: "3 / 1",
      data,
      children: [Grid({ horizontal: true }), Line({ dataKey: "value" }), XAxis(), StaticTooltip(false)]
    }) as never
  )
)
