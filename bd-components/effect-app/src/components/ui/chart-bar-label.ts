import { Bar, BarChart, CartesianGrid, LabelList, XAxis } from "./_charts/index.ts"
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

export const ChartBarLabel = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Bar Chart - Label"),
      CardDescription(h).children("January - June 2024")
    ),
    CardContent(h).children(
      ChartContainer(h, {
        key: options.key,
        config: chartConfig,
        chart: BarChart({ accessibilityLayer: true, data: chartData, margin: { top: 20 } }, [
          CartesianGrid({ vertical: false }),
          XAxis({
            dataKey: "month",
            tickLine: false,
            tickMargin: 10,
            axisLine: false,
            tickFormatter: (value) => value.slice(0, 3)
          }),
          ChartTooltip({ cursor: false, content: ChartTooltipContent({ hideLabel: true }) }),
          Bar({ dataKey: "desktop", fill: "var(--color-desktop)", radius: 8 }, [
            LabelList({ position: "top", offset: 12, className: "fill-foreground", fontSize: 12 })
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
