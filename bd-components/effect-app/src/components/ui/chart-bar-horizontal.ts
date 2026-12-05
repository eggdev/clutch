import { Bar, BarChart, XAxis, YAxis } from "./_charts/index.ts"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const chartData = [
  { month: "January", desktop: 186 },
  { month: "February", desktop: 305 },
  { month: "March", desktop: 237 },
  { month: "April", desktop: 73 },
  { month: "May", desktop: 209 },
  { month: "June", desktop: 214 }
]

const chartConfig = {
  desktop: {
    label: "Desktop",
    color: "var(--chart-1)"
  }
}

export const ChartBarHorizontal = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Bar Chart - Horizontal"),
      CardDescription(h).children("January - June 2024")
    ),
    CardContent(h).children(
      ChartContainer(h, {
        key: options.key,
        config: chartConfig,
        chart: BarChart({ accessibilityLayer: true, data: chartData, layout: "vertical", margin: { left: -20 } }, [
          XAxis({ type: "number", dataKey: "desktop", hide: true }),
          YAxis({
            dataKey: "month",
            type: "category",
            tickLine: false,
            tickMargin: 10,
            axisLine: false,
            tickFormatter: (value) => value.slice(0, 3)
          }),
          ChartTooltip({ cursor: false, content: ChartTooltipContent({ hideLabel: true }) }),
          Bar({ dataKey: "desktop", fill: "var(--color-desktop)", radius: 5 })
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
