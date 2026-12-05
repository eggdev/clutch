import { Label, PolarRadiusAxis, RadialBar, RadialBarChart } from "./_charts/index.ts"
import { ChartCard } from "./_chart-card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const chartData = [{ month: "january", mobile: 570, desktop: 1260 }]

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

const totalVisitors = chartData[0]!.desktop + chartData[0]!.mobile

export const ChartRadialStacked = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    cardClassName: "flex flex-col",
    headerClassName: "items-center pb-0",
    contentClassName: "flex flex-1 items-center pb-0",
    title: "Radial Chart - Stacked",
    description: "January - June 2024",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      className: "mx-auto aspect-square w-full max-w-[15.625rem]",
      chart: RadialBarChart({ data: chartData, endAngle: 180, innerRadius: 80, outerRadius: 110 }, [
        RadialBar({ dataKey: "mobile", fill: "var(--color-mobile)", stackId: "a", cornerRadius: 5, className: "stroke-transparent stroke-2" }),
        RadialBar({ dataKey: "desktop", stackId: "a", cornerRadius: 5, fill: "var(--color-desktop)", className: "stroke-transparent stroke-2" }),
        ChartTooltip({ cursor: false, content: ChartTooltipContent({ hideLabel: true }) }),
        PolarRadiusAxis({ tick: false, tickLine: false, axisLine: false }, [
          Label({
            content: ({ viewBox, h: hh }: any) => {
              if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                return hh.svgText.attrs({ x: String(viewBox.cx), y: String(viewBox.cy), "text-anchor": "middle" }).children(
                  hh.tspan
                    .attrs({ x: String(viewBox.cx), y: String((viewBox.cy || 0) - 16), class: "fill-foreground text-2xl font-bold" })
                    .children(totalVisitors.toLocaleString()),
                  hh.tspan
                    .attrs({ x: String(viewBox.cx), y: String((viewBox.cy || 0) + 4), class: "fill-muted-foreground" })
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
