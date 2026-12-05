import { stateless } from "../demo"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { SegmentBackground, SegmentLineFrom, SegmentLineTo } from "@/components/ui/charts/segment"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 28 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14)
}))

export default stateless("ChartsSegmentDemo", (h: any) =>
  LineChart(h, {
    key: "charts-segment",
    aspectRatio: "3 / 1",
    data,
    children: [
      Grid({ horizontal: true }),
      SegmentBackground(),
      SegmentLineFrom(),
      SegmentLineTo({ variant: "gradient" }),
      Line({ dataKey: "revenue" }),
      XAxis(),
      YAxis(),
      ChartTooltip()
    ]
  })
)
