import { CartesianGrid, Line, LineChart, XAxis } from "./_charts/index.ts"
import { ChartCard, trendingFooter } from "./_chart-card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { GitCommitVertical, Icon } from "@/lib/icons"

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

export const ChartLineDotsCustom = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    title: "Line Chart - Custom Dots",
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
          type: "natural",
          stroke: "var(--color-desktop)",
          strokeWidth: 2,
          dot: ({ cx, cy, h }: { cx?: number; cy?: number; payload?: { month?: string }; h: any }) => {
            if (cx == null || cy == null) return h.g

            const r = 24

            return Icon(h, GitCommitVertical, {
              attrs: {
                x: String(cx - r / 2),
                y: String(cy - r / 2),
                width: String(r),
                height: String(r),
                fill: "var(--background)",
                stroke: "var(--color-desktop)"
              }
            })
          }
        })
      ])
    }),
    
    footer: trendingFooter(h)
  })
