import { Pie, PieChart } from "./_charts/index.ts"
import { ChartCard } from "./_chart-card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const desktopData = [
  { month: "january", desktop: 186, fill: "var(--color-january)" },
  { month: "february", desktop: 305, fill: "var(--color-february)" },
  { month: "march", desktop: 237, fill: "var(--color-march)" },
  { month: "april", desktop: 173, fill: "var(--color-april)" },
  { month: "may", desktop: 209, fill: "var(--color-may)" }
]

const mobileData = [
  { month: "january", mobile: 80, fill: "var(--color-january)" },
  { month: "february", mobile: 200, fill: "var(--color-february)" },
  { month: "march", mobile: 120, fill: "var(--color-march)" },
  { month: "april", mobile: 190, fill: "var(--color-april)" },
  { month: "may", mobile: 130, fill: "var(--color-may)" }
]

const chartConfig = {
  visitors: {
    label: "Visitors"
  },
  desktop: {
    label: "Desktop"
  },
  mobile: {
    label: "Mobile"
  },
  january: {
    label: "January",
    color: "var(--chart-1)"
  },
  february: {
    label: "February",
    color: "var(--chart-2)"
  },
  march: {
    label: "March",
    color: "var(--chart-3)"
  },
  april: {
    label: "April",
    color: "var(--chart-4)"
  },
  may: {
    label: "May",
    color: "var(--chart-5)"
  }
}

export const ChartPieStacked = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    cardClassName: "flex flex-col",
    headerClassName: "items-center pb-0",
    contentClassName: "flex-1 pb-0",
    title: "Pie Chart - Stacked",
    description: "January - June 2024",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      className: "mx-auto aspect-square max-h-[15.625rem]",
      chart: PieChart({}, [
        ChartTooltip({
          content: ChartTooltipContent({
            labelKey: "visitors",
            nameKey: "month",
            indicator: "line",
            labelFormatter: (_: unknown, payload: any) => chartConfig[payload?.[0].dataKey as keyof typeof chartConfig].label
          })
        }),
        Pie({ data: desktopData, dataKey: "desktop", outerRadius: 60 }),
        Pie({ data: mobileData, dataKey: "mobile", innerRadius: 70, outerRadius: 90 })
      ])
    }),
    footerClassName: "flex-col gap-2 text-sm",
    footer: [
      h.div.attr("class", "flex items-center gap-2 leading-none font-medium").children(
        "Trending up by 5.2% this month ",
        Icon(h, TrendingUp, { className: "h-4 w-4" })
      ),
      h.div.attr("class", "leading-none text-muted-foreground").children("Showing total visitors for the last 6 months")
    ]
  })
