import { CartesianGrid, Line, LineChart, XAxis } from "./_charts/index.ts"
import { ChartCard, trendingFooter } from "./_chart-card.ts"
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
    color: "var(--chart-1)"
  },
  mobile: {
    label: "Mobile",
    color: "var(--chart-2)"
  }
}

export const ChartLineMultiple = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    title: "Line Chart - Multiple",
    description: "January - June 2024",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      chart: LineChart({ accessibilityLayer: true, data: chartData, margin: { left: 12, right: 12 } }, [
        CartesianGrid({ vertical: false }),
        XAxis({
          dataKey: "month",
          tickLine: false,
          axisLine: false,
          tickMargin: 8,
          tickFormatter: (value) => value.slice(0, 3)
        }),
        ChartTooltip({ cursor: false, content: ChartTooltipContent() }),
        Line({
          dataKey: "desktop",
          type: "monotone",
          stroke: "var(--color-desktop)",
          strokeWidth: 2,
          dot: false
        }),
        Line({
          dataKey: "mobile",
          type: "monotone",
          stroke: "var(--color-mobile)",
          strokeWidth: 2,
          dot: false
        })
      ])
    }),
    footerClassName: "",
    footer: [
      h.div.attr("class", "flex w-full items-start gap-2 text-sm").children(
        h.div.attr("class", "grid gap-2").children(
          h.div.attr("class", "flex items-center gap-2 leading-none font-medium").children(
            "Trending up by 5.2% this month ",
            Icon(h, TrendingUp, { className: "h-4 w-4" })
          ),
          h.div.attr("class", "flex items-center gap-2 leading-none text-muted-foreground").children(
            "Showing total visitors for the last 6 months"
          )
        )
      )
    ]
  })
