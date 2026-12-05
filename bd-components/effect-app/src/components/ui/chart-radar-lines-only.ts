import { PolarAngleAxis, PolarGrid, Radar, RadarChart } from "./_charts/index.ts"
import { ChartCard } from "./_chart-card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const chartData = [
  { month: "January", desktop: 186, mobile: 160 },
  { month: "February", desktop: 185, mobile: 170 },
  { month: "March", desktop: 207, mobile: 180 },
  { month: "April", desktop: 173, mobile: 160 },
  { month: "May", desktop: 160, mobile: 190 },
  { month: "June", desktop: 174, mobile: 204 }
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

export const ChartRadarLinesOnly = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    headerClassName: "items-center pb-4",
    contentClassName: "pb-0",
    title: "Radar Chart - Lines Only",
    description: "Showing total visitors for the last 6 months",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      className: "mx-auto aspect-square max-h-[15.625rem]",
      chart: RadarChart({ data: chartData }, [
        ChartTooltip({ cursor: false, content: ChartTooltipContent({ indicator: "line" }) }),
        PolarAngleAxis({ dataKey: "month" }),
        PolarGrid({ radialLines: false }),
        Radar({ dataKey: "desktop", fill: "var(--color-desktop)", fillOpacity: 0, stroke: "var(--color-desktop)", strokeWidth: 2 }),
        Radar({ dataKey: "mobile", fill: "var(--color-mobile)", fillOpacity: 0, stroke: "var(--color-mobile)", strokeWidth: 2 })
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
