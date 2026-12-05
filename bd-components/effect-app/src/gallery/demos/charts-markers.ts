import { stateless } from "../demo"
import { ChartMarkers } from "@/components/ui/charts/markers"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14)
}))

const items = [
  { date: new Date(2025, 0, 6), icon: "A", title: "Launch", description: "Version 1.0 shipped" },
  { date: new Date(2025, 0, 6), icon: "B", title: "Campaign", description: "Spring campaign", href: "#campaign" },
  { date: new Date(2025, 0, 6), icon: "C", title: "Press", description: "Press release" },
  { date: new Date(2025, 0, 14), icon: "D", title: "Outage", color: "var(--chart-2)" },
  { date: new Date(2025, 0, 20), icon: "E", title: "Pricing" }
]

export default stateless("ChartsMarkersDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    LineChart(h, {
      key: "charts-markers",
      data,
      margin: { top: 60 },
      children: [
        Grid({ horizontal: true }),
        Line({ dataKey: "revenue" }),
        XAxis(),
        YAxis(),
        ChartTooltip(),
        ChartMarkers({ items })
      ]
    }) as never
  )
)
