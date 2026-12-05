import { Label, PolarGrid, PolarRadiusAxis, RadialBar, RadialBarChart } from "./_charts/index.ts"
import { ChartCard } from "./_chart-card.ts"
import { ChartContainer } from "./chart.ts"
import { Icon, TrendingUp } from "@/lib/icons"

const chartData = [
  { browser: "safari", visitors: 200, fill: "var(--color-safari)" }
]

const chartConfig = {
  visitors: {
    label: "Visitors"
  },
  safari: {
    label: "Safari",
    color: "var(--chart-2)"
  }
}

export const ChartRadialText = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    cardClassName: "flex flex-col",
    headerClassName: "items-center pb-0",
    contentClassName: "flex-1 pb-0",
    title: "Radial Chart - Text",
    description: "January - June 2024",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      className: "mx-auto aspect-square max-h-[15.625rem]",
      chart: RadialBarChart({ data: chartData, startAngle: 0, endAngle: 250, outerRadius: 90, innerRadius: 80 }, [
        PolarGrid({ gridType: "circle", radialLines: false, stroke: "none", className: "first:fill-muted last:fill-background", polarRadius: [90, 80] }),
        RadialBar({ dataKey: "visitors", background: true, cornerRadius: 10 }),
        PolarRadiusAxis({ tick: false, tickLine: false, axisLine: false }, [
          Label({
            content: ({ viewBox, h: hh }: any) => {
              if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                return hh.svgText
                  .attrs({ x: String(viewBox.cx), y: String(viewBox.cy), "text-anchor": "middle", "dominant-baseline": "middle" })
                  .children(
                    hh.tspan
                      .attrs({ x: String(viewBox.cx), y: String(viewBox.cy), class: "fill-foreground text-4xl font-bold" })
                      .children(chartData[0]!.visitors.toLocaleString()),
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
