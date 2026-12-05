import { CartesianGrid, LabelList, Line, LineChart } from "./_charts/index.ts"
import { ChartCard, trendingFooter } from "./_chart-card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"

const chartData = [
  { browser: "chrome", visitors: 275, fill: "var(--color-chrome)" },
  { browser: "safari", visitors: 200, fill: "var(--color-safari)" },
  { browser: "firefox", visitors: 187, fill: "var(--color-firefox)" },
  { browser: "edge", visitors: 173, fill: "var(--color-edge)" },
  { browser: "other", visitors: 90, fill: "var(--color-other)" }
]

const chartConfig = {
  visitors: {
    label: "Visitors",
    color: "var(--chart-2)"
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

export const ChartLineLabelCustom = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    title: "Line Chart - Custom Label",
    description: "January - June 2024",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      chart: LineChart({ accessibilityLayer: true, data: chartData, margin: { top: 24, left: 24, right: 24 } }, [
        CartesianGrid({ vertical: false }),
        ChartTooltip({
          cursor: false,
          content: ChartTooltipContent({ indicator: "line", nameKey: "visitors", hideLabel: true })
        }),
        Line(
          {
            dataKey: "visitors",
            type: "natural",
            stroke: "var(--color-visitors)",
            strokeWidth: 2,
            dot: { fill: "var(--color-visitors)" },
            activeDot: { r: 6 }
          },
          [
            LabelList({
              position: "top",
              offset: 12,
              className: "fill-foreground",
              fontSize: 12,
              dataKey: "browser",
              formatter: (value: string) => chartConfig[value as keyof typeof chartConfig]?.label
            })
          ]
        )
      ])
    }),
    
    footer: trendingFooter(h)
  })
