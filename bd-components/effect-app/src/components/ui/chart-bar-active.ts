import { Bar, BarChart, CartesianGrid, Rectangle, XAxis } from "./_charts/index.ts"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const chartData = [
  { browser: "chrome", visitors: 187, fill: "var(--color-chrome)" },
  { browser: "safari", visitors: 200, fill: "var(--color-safari)" },
  { browser: "firefox", visitors: 275, fill: "var(--color-firefox)" },
  { browser: "edge", visitors: 173, fill: "var(--color-edge)" },
  { browser: "other", visitors: 90, fill: "var(--color-other)" }
]

const chartConfig = {
  visitors: {
    label: "Visitors"
  },
  chrome: {
    label: "Chrome",
    color: "var(--chart-1)"
  },
  safari: {
    label: "Safari",
    color: "var(--chart-2)"
  },
  firefox: {
    label: "Firefox",
    color: "var(--chart-3)"
  },
  edge: {
    label: "Edge",
    color: "var(--chart-4)"
  },
  other: {
    label: "Other",
    color: "var(--chart-5)"
  }
}

const ACTIVE_INDEX = 2

export const ChartBarActive = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Bar Chart - Active"),
      CardDescription(h).children("January - June 2024")
    ),
    CardContent(h).children(
      ChartContainer(h, {
        key: options.key,
        config: chartConfig,
        chart: BarChart({ accessibilityLayer: true, data: chartData }, [
          CartesianGrid({ vertical: false }),
          XAxis({
            dataKey: "browser",
            tickLine: false,
            tickMargin: 10,
            axisLine: false,
            tickFormatter: (value) => (chartConfig as Record<string, { label?: string }>)[value]?.label
          }),
          ChartTooltip({ cursor: false, content: ChartTooltipContent({ hideLabel: true }) }),
          Bar({
            dataKey: "visitors",
            strokeWidth: 2,
            radius: 8,
            shape: ({ index, ...props }: any) =>
              index === ACTIVE_INDEX
                ? Rectangle({
                    ...props,
                    fillOpacity: 0.8,
                    stroke: props.payload?.fill,
                    strokeDasharray: 4,
                    strokeDashoffset: 4
                  })
                : Rectangle(props)
          })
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
