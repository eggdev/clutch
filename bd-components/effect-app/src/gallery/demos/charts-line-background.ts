import { stateless } from "../demo"
import { Background } from "@/components/ui/charts/background"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { XAxis } from "@/components/ui/charts/x-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14)
}))

export default stateless("ChartsLineBackgroundDemo", (h: any) =>
  h.div.class("flex flex-col gap-4").children(
    LineChart(h, {
      key: "charts-line-background-a",
      aspectRatio: "3 / 1",
      data,
      children: [Background({}), Line({ dataKey: "revenue" }), XAxis(), ChartTooltip()]
    }),
    LineChart(h, {
      key: "charts-line-background-b",
      aspectRatio: "3 / 1",
      data,
      children: [
        Background({ fadeVertical: false, opacity: 0.8, pattern: "dots", scale: 1.5 }),
        Line({ dataKey: "revenue", stroke: "var(--chart-2)" }),
        XAxis(),
        ChartTooltip()
      ]
    })
  )
)
