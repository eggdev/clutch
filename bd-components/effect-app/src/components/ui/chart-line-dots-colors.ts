import { CartesianGrid, Dot, Line, LineChart } from "./_charts/index.ts"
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

export const ChartLineDotsColors = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    title: "Line Chart - Dots Colors",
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
        Line({
          dataKey: "visitors",
          type: "natural",
          stroke: "var(--color-visitors)",
          strokeWidth: 2,
          dot: ({ payload, cx, cy }: { payload: { fill: string }; cx: number; cy: number }) =>
            Dot({ r: 5, cx, cy, fill: payload.fill, stroke: payload.fill })
        })
      ])
    }),
    
    footer: trendingFooter(h)
  })
