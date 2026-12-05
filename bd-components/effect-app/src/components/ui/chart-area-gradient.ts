import { Area, AreaChart, CartesianGrid, XAxis, Svg } from "./_charts/index.ts"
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
    color: "var(--chart-1)",
  },
  mobile: {
    label: "Mobile",
    color: "var(--chart-2)",
  }
}

export const ChartAreaGradient = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Area Chart - Gradient"),
      CardDescription(h).children("Showing total visitors for the last 6 months")
    ),
    CardContent(h).children(
      ChartContainer(h, {
        key: options.key,
        config: chartConfig,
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
          Svg((h) =>
            h.defs.children(
            h.linearGradient.attrs({ id: "fillDesktop", x1: "0", y1: "0", x2: "0", y2: "1" }).children(
              h.stop.attrs({ offset: "5%", "stop-color": "var(--color-desktop)", "stop-opacity": "0.8" }),
              h.stop.attrs({ offset: "95%", "stop-color": "var(--color-desktop)", "stop-opacity": "0.1" })
            ),
            h.linearGradient.attrs({ id: "fillMobile", x1: "0", y1: "0", x2: "0", y2: "1" }).children(
              h.stop.attrs({ offset: "5%", "stop-color": "var(--color-mobile)", "stop-opacity": "0.8" }),
              h.stop.attrs({ offset: "95%", "stop-color": "var(--color-mobile)", "stop-opacity": "0.1" })
            )
            )
          ),
          Area({ dataKey: "mobile", type: "natural", fill: "url(#fillMobile)", fillOpacity: 0.4, stroke: "var(--color-mobile)", stackId: "a" }),
          Area({ dataKey: "desktop", type: "natural", fill: "url(#fillDesktop)", fillOpacity: 0.4, stroke: "var(--color-desktop)", stackId: "a" })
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
