import { CartesianGrid, LabelList, Line, LineChart, XAxis } from "./_charts/index.ts"
import { ChartCard, trendingFooter } from "./_chart-card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"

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

export const ChartLineLabel = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    title: "Line Chart - Label",
    description: "January - June 2024",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      chart: LineChart({ accessibilityLayer: true, data: chartData, margin: { top: 20, left: 12, right: 12 } }, [
        CartesianGrid({ vertical: false }),
        XAxis({
          dataKey: "month",
          tickLine: false,
          axisLine: false,
          tickMargin: 8,
          tickFormatter: (value) => value.slice(0, 3)
        }),
        ChartTooltip({ cursor: false, content: ChartTooltipContent({ indicator: "line" }) }),
        Line(
          {
            dataKey: "desktop",
            type: "natural",
            stroke: "var(--color-desktop)",
            strokeWidth: 2,
            dot: { fill: "var(--color-desktop)" },
            activeDot: { r: 6 }
          },
          [LabelList({ position: "top", offset: 12, className: "fill-foreground", fontSize: 12 })]
        )
      ])
    }),
    
    footer: trendingFooter(h)
  })
