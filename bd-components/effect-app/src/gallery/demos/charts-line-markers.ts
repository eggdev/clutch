import { stateless } from "../demo"
import { Area } from "@/components/ui/charts/area"
import { AreaChart } from "@/components/ui/charts/area-chart"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
  cost: Math.round(520 + Math.cos(i * 0.5) * 140 + i * 8)
}))

export default stateless("ChartsLineMarkersDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    LineChart(h, {
      key: "charts-line-markers",
      data,
      children: [
        Grid({ horizontal: true }),
        Line({ dataKey: "revenue", showMarkers: true }),
        Line({ dataKey: "cost", stroke: "var(--chart-2)", showMarkers: true, markers: { radius: 4, strokeWidth: 0 } }),
        XAxis(),
        YAxis(),
        ChartTooltip()
      ]
    }) as never,
    AreaChart(h, {
      key: "charts-area-markers",
      data,
      aspectRatio: "4 / 1",
      children: [
        Grid({ horizontal: true }),
        Area({
          dataKey: "revenue",
          showMarkers: true,
          markers: { radius: 3, ringGap: 1, strokeWidth: 1.5, outlineWidth: 2, inactiveOpacity: 0.3, inactiveBlur: 1 }
        }),
        XAxis(),
        ChartTooltip()
      ]
    }) as never
  )
)
