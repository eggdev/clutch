import { Area, AreaChart, CartesianGrid, XAxis } from "./_charts/index.ts"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"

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

export const ChartAreaDefault = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Area Chart"),
      CardDescription(h).children("Showing total visitors for the last 6 months")
    ),
    CardContent(h).children(
      ChartContainer(h, {
        key: options.key,
        config: chartConfig,
        className: "aspect-video w-full",
        chart: AreaChart({ accessibilityLayer: true, data: chartData, margin: { left: 12, right: 12 } }, [
          CartesianGrid({ vertical: false }),
          XAxis({
            dataKey: "month",
            tickLine: false,
            axisLine: false,
            tickMargin: 8,
            tickFormatter: (value) => value.slice(0, 3)
          }),
          ChartTooltip({ cursor: false, content: ChartTooltipContent() }),
          Area({
            dataKey: "desktop",
            type: "natural",
            fill: "var(--chart-1)",
            fillOpacity: 0.4,
            stroke: "var(--chart-1)"
          })
        ])
      })
    ),
    CardFooter(h, { className: "flex-col items-start gap-2 text-sm" }).children(
      h.div.attr("class", "flex gap-2 leading-none font-medium").children("Trending up by 5.2% this month"),
      h.div.attr("class", "leading-none text-muted-foreground").children("January - June 2024")
    )
  )
