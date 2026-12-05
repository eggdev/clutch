import { Bar, BarChart, CartesianGrid, Cell, LabelList } from "./_charts/index.ts"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const chartData = [
  { month: "January", visitors: 186 },
  { month: "February", visitors: 205 },
  { month: "March", visitors: -207 },
  { month: "April", visitors: 173 },
  { month: "May", visitors: -209 },
  { month: "June", visitors: 214 }
]

const chartConfig = {
  visitors: {
    label: "Visitors"
  }
}

export const ChartBarNegative = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Bar Chart - Negative"),
      CardDescription(h).children("January - June 2024")
    ),
    CardContent(h).children(
      ChartContainer(h, {
        key: options.key,
        config: chartConfig,
        chart: BarChart({ accessibilityLayer: true, data: chartData }, [
          CartesianGrid({ vertical: false }),
          ChartTooltip({ cursor: false, content: ChartTooltipContent({ hideLabel: true, hideIndicator: true }) }),
          Bar({ dataKey: "visitors" }, [
            LabelList({ position: "top", dataKey: "month", fillOpacity: 1 }),
            ...chartData.map((item) => Cell({ fill: item.visitors > 0 ? "var(--chart-1)" : "var(--chart-2)" }))
          ])
        ])
      })
    ),
    CardFooter(h, { className: "flex-col items-start gap-2 text-sm" }).children(
      h.div.attr("class", "flex gap-2 leading-none font-medium").children(
        "Trending up by 5.2% this month ",
        Icon(h, TrendingUp, { className: "h-4 w-4" })
      ),
      h.div.attr("class", "leading-none text-muted-foreground").children("Showing total visitors for the last 6 months")
    )
  )
