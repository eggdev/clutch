import { stateless } from "../demo"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ReferenceArea } from "@/components/ui/charts/reference-area"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14)
}))

export default stateless("ChartsLineReferenceAreaDemo", (h) =>
  LineChart(h, {
    key: "charts-line-reference-area",
    data,
    children: [
      Grid({ horizontal: true }),
      ReferenceArea({ y1: 1000, y2: 1200, axisLabelColor: "var(--chart-2)", showMarkers: true, markerColor: "var(--chart-2)" }),
      ReferenceArea({ y1: 700, y2: 850, pattern: "diagonal", strokeStyle: "solid", fadeEdges: false }),
      Line({ dataKey: "revenue" }),
      XAxis(),
      YAxis(),
      ChartTooltip()
    ]
  })
)
