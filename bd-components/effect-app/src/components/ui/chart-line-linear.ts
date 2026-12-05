import { CartesianGrid, Line, LineChart, XAxis } from "./_charts/index.ts"
import { ChartCard, trendingFooter } from "./_chart-card.ts"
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

export const ChartLineLinear = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    title: "Line Chart - Linear",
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
        ChartTooltip({ cursor: false, content: ChartTooltipContent({ hideLabel: true }) }),
        Line({
          dataKey: "desktop",
          type: "linear",
          stroke: "var(--color-desktop)",
          strokeWidth: 2,
          dot: false
        })
      ])
    }),
    
    footer: trendingFooter(h)
  })
