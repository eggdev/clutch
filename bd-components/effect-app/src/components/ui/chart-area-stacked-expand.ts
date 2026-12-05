import { Area, AreaChart, CartesianGrid, XAxis } from "./_charts/index.ts"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const chartData = [
  { month: "January", desktop: 186, mobile: 80, other: 45 },
  { month: "February", desktop: 305, mobile: 200, other: 100 },
  { month: "March", desktop: 237, mobile: 120, other: 150 },
  { month: "April", desktop: 73, mobile: 190, other: 50 },
  { month: "May", desktop: 209, mobile: 130, other: 100 },
  { month: "June", desktop: 214, mobile: 140, other: 160 }
]

const chartConfig = {
  desktop: {
    label: "Desktop",
    color: "var(--chart-1)",
  },
  mobile: {
    label: "Mobile",
    color: "var(--chart-2)",
  },
  other: {
    label: "Other",
    color: "var(--chart-3)",
  }
}

export const ChartAreaStackedExpand = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Area Chart - Stacked Expanded"),
      CardDescription(h).children("Showing total visitors for the last 6months")
    ),
    CardContent(h).children(
      ChartContainer(h, {
        key: options.key,
        config: chartConfig,
        chart: AreaChart({ accessibilityLayer: true, data: chartData, margin: { left: 12, right: 12, top: 12 }, stackOffset: "expand" }, [
          CartesianGrid({ vertical: false }),
          XAxis({
            dataKey: "month",
            tickLine: false,
            axisLine: false,
            tickMargin: 8,
            tickFormatter: (value) => value.slice(0, 3)
          }),
          ChartTooltip({ cursor: false, content: ChartTooltipContent({ indicator: "line" }) }),
          Area({ dataKey: "other", type: "natural", fill: "var(--color-other)", fillOpacity: 0.1, stroke: "var(--color-other)", stackId: "a" }),
          Area({ dataKey: "mobile", type: "natural", fill: "var(--color-mobile)", fillOpacity: 0.4, stroke: "var(--color-mobile)", stackId: "a" }),
          Area({ dataKey: "desktop", type: "natural", fill: "var(--color-desktop)", fillOpacity: 0.4, stroke: "var(--color-desktop)", stackId: "a" })
        ])
      })
    ),
    CardFooter(h).children(
      h.div.attr("class", "flex w-full items-start gap-2 text-sm").children(
        h.div.attr("class", "grid gap-2").children(
          h.div.attr("class", "flex items-center gap-2 leading-none font-medium").children(
            "Trending up by 5.2% this month ",
            Icon(h, TrendingUp, { className: "h-4 w-4" })
          ),
          h.div.attr("class", "flex items-center gap-2 leading-none text-muted-foreground").children("January - June 2024")
        )
      )
    )
  )
