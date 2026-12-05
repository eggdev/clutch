import { RadialBar, RadialBarChart } from "./_charts/index.ts"
import { ChartCard } from "./_chart-card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"

const chartData = [
  { browser: "chrome", visitors: 275, fill: "var(--chart-1)" },
  { browser: "safari", visitors: 200, fill: "var(--chart-2)" },
  { browser: "firefox", visitors: 187, fill: "var(--chart-3)" },
  { browser: "edge", visitors: 173, fill: "var(--chart-4)" },
  { browser: "other", visitors: 90, fill: "var(--chart-5)" }
]

const chartConfig = {
  visitors: { label: "Visitors" },
  chrome: { label: "Chrome", color: "var(--chart-1)" },
  safari: { label: "Safari", color: "var(--chart-2)" },
  firefox: { label: "Firefox", color: "var(--chart-3)" },
  edge: { label: "Edge", color: "var(--chart-4)" },
  other: { label: "Other", color: "var(--chart-5)" }
}

export const ChartRadialDefault = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    cardClassName: "flex flex-col",
    headerClassName: "items-center pb-0",
    contentClassName: "flex-1 pb-0",
    title: "Radial Chart",
    description: "January - June 2024",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      className: "mx-auto aspect-square max-h-[15.625rem]",
      chart: RadialBarChart({ data: chartData, innerRadius: 30, outerRadius: 110 }, [
        ChartTooltip({ cursor: false, content: ChartTooltipContent() }),
        RadialBar({ dataKey: "visitors", background: true })
      ])
    }),
    footerClassName: "flex-col gap-2 text-sm",
    footer: [
      h.div.attr("class", "leading-none font-medium").children("Trending up by 5.2% this month"),
      h.div.attr("class", "leading-none text-muted-foreground").children("Showing total visitors for the last 6 months")
    ]
  })
