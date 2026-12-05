import { Label, Pie, PieChart } from "./_charts/index.ts"
import { ChartCard } from "./_chart-card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const chartData = [
  { browser: "chrome", visitors: 275, fill: "var(--color-chrome)" },
  { browser: "safari", visitors: 200, fill: "var(--color-safari)" },
  { browser: "firefox", visitors: 287, fill: "var(--color-firefox)" },
  { browser: "edge", visitors: 173, fill: "var(--color-edge)" },
  { browser: "other", visitors: 190, fill: "var(--color-other)" }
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

const totalVisitors = chartData.reduce((acc, curr) => acc + curr.visitors, 0)

export const ChartPieDonutText = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    cardClassName: "flex flex-col",
    headerClassName: "items-center pb-0",
    contentClassName: "flex-1 pb-0",
    title: "Pie Chart - Donut with Text",
    description: "January - June 2024",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      className: "mx-auto aspect-square max-h-[15.625rem]",
      chart: PieChart({}, [
        ChartTooltip({ cursor: false, content: ChartTooltipContent({ hideLabel: true }) }),
        Pie({ data: chartData, dataKey: "visitors", nameKey: "browser", innerRadius: 60, strokeWidth: 5 }, [
            Label({
              content: ({ viewBox, h: hh }: any) => {
                if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                  return hh.svgText
                    .attrs({ x: String(viewBox.cx), y: String(viewBox.cy), "text-anchor": "middle", "dominant-baseline": "middle" })
                    .children(
                      hh.tspan
                        .attrs({ x: String(viewBox.cx), y: String(viewBox.cy), class: "fill-foreground text-3xl font-bold" })
                        .children(totalVisitors.toLocaleString()),
                      hh.tspan
                        .attrs({ x: String(viewBox.cx), y: String((viewBox.cy || 0) + 24), class: "fill-muted-foreground" })
                        .children("Visitors")
                    )
                }
              }
            })
          ])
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
