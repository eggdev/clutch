import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { Scatter } from "@/components/ui/charts/scatter"
import { ScatterChart } from "@/components/ui/charts/scatter-chart"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"
import { stateless } from "../demo"

// Six months, eight samples each: points share an x value (a strip plot).
const data = Array.from({ length: 48 }, (_, i) => {
  const month = Math.floor(i / 8)
  const k = i % 8
  return {
    date: new Date(2025, month, 1),
    score: Math.round(60 + Math.sin(i * 1.7) * 25 + month * 5),
    rating: Math.round(40 + Math.cos(i * 1.3) * 20 + k * 2)
  }
})

const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short" })
const formatXLabel = (date: Date) => monthFmt.format(date)

export default stateless("ChartsScatterJitterDemo", (h: any) =>
  ScatterChart(h, {
    key: "charts-scatter-jitter",
    aspectRatio: "3 / 1",
    data,
    jitter: { x: 0.6, y: 4, seed: 3 },
    formatXLabel,
    children: [
      Grid({ horizontal: true }),
      Scatter({ dataKey: "score", inactiveMode: "blur" }),
      Scatter({ dataKey: "rating", radius: 4 }),
      XAxis(),
      YAxis(),
      ChartTooltip()
    ]
  })
)
