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

export default stateless("ChartsLineDashTailDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    LineChart(h, {
      key: "charts-line-dash-tail",
      data,
      aspectRatio: "3 / 1",
      children: [
        Grid({ horizontal: true }),
        Line({ dataKey: "revenue", dashFromIndex: 18 }),
        Line({ dataKey: "cost", stroke: "var(--chart-2)", dashFromIndex: 14, dashArray: "2,6", strokeGradient: ["var(--chart-2)", "var(--chart-4)"] }),
        XAxis(),
        YAxis(),
        ChartTooltip()
      ]
    }) as never,
    AreaChart(h, {
      key: "charts-area-dash-tail",
      data,
      aspectRatio: "3 / 1",
      children: [
        Grid({ horizontal: true }),
        Area({ dataKey: "revenue", dashFromIndex: 16 }),
        XAxis(),
        ChartTooltip()
      ]
    }) as never
  )
)
