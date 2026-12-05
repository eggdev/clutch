import { stateless } from "../demo"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { Weekends } from "@/components/ui/charts/weekends"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 28 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14)
}))

export default stateless("ChartsLineWeekendsDemo", (h: any) =>
  h.div.class("flex flex-col gap-4").children(
    LineChart(h, {
      key: "charts-line-weekends-a",
      aspectRatio: "3 / 1",
      data,
      children: [Grid({ horizontal: true }), Weekends({}), Line({ dataKey: "revenue" }), XAxis(), YAxis(), ChartTooltip()]
    }),
    LineChart(h, {
      key: "charts-line-weekends-b",
      aspectRatio: "3 / 1",
      data,
      children: [
        Grid({ horizontal: true }),
        Weekends({ align: "centered", fill: "var(--chart-2)", fillType: "solid", weekendDays: [5, 6] }),
        Line({ dataKey: "revenue", stroke: "var(--chart-2)" }),
        XAxis(),
        YAxis(),
        ChartTooltip()
      ]
    })
  )
)
