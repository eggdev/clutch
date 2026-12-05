import { PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "./_charts/index.ts"
import { ChartCard } from "./_chart-card.ts"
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

export const ChartRadarRadius = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    headerClassName: "items-center pb-4",
    contentClassName: "pb-0",
    title: "Radar Chart - Radius Axis",
    description: "Showing total visitors for the last 6 months",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      className: "mx-auto aspect-square max-h-[15.625rem]",
      chart: RadarChart({ data: chartData }, [
        ChartTooltip({ cursor: false, content: ChartTooltipContent({ indicator: "line", labelKey: "month" }) }),
        PolarGrid(),
        Radar({ dataKey: "desktop", fill: "var(--color-desktop)", fillOpacity: 0.6 }),
        Radar({ dataKey: "mobile", fill: "var(--color-mobile)" }),
        PolarRadiusAxis({ angle: 60, stroke: "var(--foreground)", orientation: "middle", axisLine: false })
      ])
    }),
    footerClassName: "flex-col gap-2 text-sm",
    footer: [
      h.div.attr("class", "flex items-center gap-2 leading-none font-medium").children(
        "Trending up by 5.2% this month ",
        Icon(h, TrendingUp, { className: "h-4 w-4" })
      ),
      h.div.attr("class", "flex items-center gap-2 leading-none text-muted-foreground").children("January - June 2024")
    ]
  })
