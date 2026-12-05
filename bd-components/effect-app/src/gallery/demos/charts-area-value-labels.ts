import { stateless } from "../demo"
import { Area } from "@/components/ui/charts/area"
import { AreaChart } from "@/components/ui/charts/area-chart"
import { Grid } from "@/components/ui/charts/grid"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  visitors: Math.round(9000 + Math.sin(i * 0.6) * 2200 + i * 140),
  signups: Math.round(4200 + Math.cos(i * 0.5) * 1200 + i * 90)
}))

export default stateless("ChartsAreaValueLabelsDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    AreaChart(h, {
      key: "charts-area-value-labels",
      data,
      aspectRatio: "3 / 1",
      children: [
        Grid({ horizontal: true }),
        Area({ dataKey: "visitors", showValue: true }),
        Area({ dataKey: "signups", stroke: "var(--chart-2)", fill: "var(--chart-2)", showValue: true, valueLabelMaxCount: 4 }),
        XAxis(),
        YAxis(),
        ChartTooltip()
      ]
    }) as never,
    AreaChart(h, {
      key: "charts-area-value-labels-fade",
      data,
      aspectRatio: "3 / 1",
      children: [
        Grid({ horizontal: true }),
        Area({
          dataKey: "visitors",
          fadeEdges: true,
          showValue: true,
          fadeValueLabels: true,
          valueLabelMinCount: 6,
          valueLabelFormatter: (value) => `${(value / 1000).toFixed(1)}k`,
          valueLabelColor: "var(--foreground)"
        }),
        XAxis(),
        ChartTooltip()
      ]
    }) as never
  )
)
