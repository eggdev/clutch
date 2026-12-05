import { stateless } from "../demo"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ProjectionLine } from "@/components/ui/charts/projection-line"
import { ProjectionLineEndMarker } from "@/components/ui/charts/projection-line-end-marker"
import { buildProjectionPath } from "@/components/ui/charts/projection-utils"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 20 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 140 + i * 24)
}))

const autoPath = buildProjectionPath({ sourceData: data, seriesKey: "revenue", mode: "auto", horizonPoints: 8 })
const targetPath = buildProjectionPath({ sourceData: data, seriesKey: "revenue", mode: "target", horizonPoints: 8, endValue: 1700 })

export default stateless("ChartsLineProjectionDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    LineChart(h, {
      key: "charts-line-projection-auto",
      data,
      children: [
        Grid({ horizontal: true }),
        Line({ dataKey: "revenue" }),
        ProjectionLine({ data: autoPath }),
        ProjectionLineEndMarker({ data: autoPath }),
        XAxis(),
        YAxis(),
        ChartTooltip()
      ]
    }) as never,
    LineChart(h, {
      key: "charts-line-projection-target",
      data,
      children: [
        Grid({ horizontal: true }),
        Line({ dataKey: "revenue" }),
        ProjectionLine({ data: targetPath, curveKind: "bezier", strokeStyle: "gradient", strokeDasharray: "2,5" }),
        ProjectionLineEndMarker({ data: targetPath, stroke: "var(--chart-5)" }),
        XAxis(),
        YAxis()
      ]
    }) as never
  )
)
