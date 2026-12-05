import { stateless } from "../demo"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { ProfitLossLegend } from "@/components/ui/charts/profit-loss-legend"
import { ProfitLossLegendHoverProvider } from "@/components/ui/charts/profit-loss-legend-hover"
import { ProfitLossLine } from "@/components/ui/charts/profit-loss-line"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  pnl: Math.round(Math.sin(i * 0.55) * 400 + 60)
}))

export default stateless("ChartsLineProfitLossDemo", (h: any) =>
  ProfitLossLegendHoverProvider(h, {
    key: "charts-line-profit-loss-hover",
    view: (hover) =>
      h.div.class("flex flex-col gap-2").children(
        LineChart(h, {
          key: "charts-line-profit-loss",
          data,
          children: [
            Grid({ highlightRowValues: [0], horizontal: true }),
            Line({ dataKey: "pnl", fadeEdges: false, showHighlight: false, stroke: "transparent" }),
            ProfitLossLine({ dataKey: "pnl" }),
            XAxis(),
            YAxis(),
            ChartTooltip()
          ]
        }),
        ProfitLossLegend(h, { key: "charts-line-profit-loss-legend", hover })
      )
  })
)
