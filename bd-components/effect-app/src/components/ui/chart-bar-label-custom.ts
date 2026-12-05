import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "./_charts/index.ts"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const chartData = [
  { month: "January", desktop: 186, mobile: 80 },
  { month: "February", desktop: 305, mobile: 200 },
  { month: "March", desktop: 237, mobile: 120 },
  { month: "April", desktop: 73, mobile: 190 },
  { month: "May", desktop: 209, mobile: 130 },
  { month: "June", desktop: 214, mobile: 140 }
]

const chartConfig = {
  desktop: {
    label: "Desktop",
    color: "var(--chart-2)"
  },
  mobile: {
    label: "Mobile",
    color: "var(--chart-2)"
  },
  label: {
    color: "var(--background)"
  }
}

export const ChartBarLabelCustom = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Bar Chart - Custom Label"),
      CardDescription(h).children("January - June 2024")
    ),
    CardContent(h).children(
      ChartContainer(h, {
        key: options.key,
        config: chartConfig,
        chart: BarChart({ accessibilityLayer: true, data: chartData, layout: "vertical", margin: { right: 16 } }, [
          CartesianGrid({ horizontal: false }),
          YAxis({
            dataKey: "month",
            type: "category",
            tickLine: false,
            tickMargin: 10,
            axisLine: false,
            tickFormatter: (value) => value.slice(0, 3),
            hide: true
          }),
          XAxis({ dataKey: "desktop", type: "number", hide: true }),
          ChartTooltip({ cursor: false, content: ChartTooltipContent({ indicator: "line" }) }),
          Bar({ dataKey: "desktop", fill: "var(--color-desktop)", radius: 4 }, [
            LabelList({
              dataKey: "month",
              position: "insideLeft",
              offset: 8,
              className: "fill-(--color-label)",
              fontSize: 12
            }),
            LabelList({
              dataKey: "desktop",
              position: "right",
              offset: 8,
              className: "fill-foreground",
              fontSize: 12
            })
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
