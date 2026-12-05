import { PolarAngleAxis, PolarGrid, Radar, RadarChart } from "./_charts/index.ts"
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

export const ChartRadarLabelCustom = (h: any, options: { readonly key?: string | undefined } = {}) =>
  ChartCard(h, {
    headerClassName: "items-center pb-4",
    contentClassName: "pb-0",
    title: "Radar Chart - Custom Label",
    description: "Showing total visitors for the last 6 months",
    chart: ChartContainer(h, {
      key: options.key,
      config: chartConfig,
      className: "mx-auto aspect-square max-h-[15.625rem]",
      chart: RadarChart({ data: chartData, margin: { top: 10, right: 10, bottom: 10, left: 10 } }, [
        ChartTooltip({ cursor: false, content: ChartTooltipContent({ indicator: "line" }) }),
        PolarAngleAxis({
          dataKey: "month",
          tick: ({ x, y, textAnchor, index, h: hh }: { x: number; y?: number; textAnchor: string; index: number; h: any }) => {
            const data = chartData[index]!
            const yValue = typeof y === "number" ? y : 0
            return hh.svgText
              .attrs({
                x: String(x),
                y: String(yValue + (index === 0 ? -10 : 0)),
                "text-anchor": textAnchor,
                "font-size": "13",
                "font-weight": "500",
                stroke: "none"
              })
              .children(
                hh.tspan.children(String(data.desktop)),
                hh.tspan.attrs({ class: "fill-muted-foreground" }).children("/"),
                hh.tspan.children(String(data.mobile)),
                hh.tspan.attrs({ x: String(x), dy: "1rem", "font-size": "12", class: "fill-muted-foreground" }).children(data.month)
              )
          }
        }),
        PolarGrid(),
        Radar({ dataKey: "desktop", fill: "var(--color-desktop)", fillOpacity: 0.6 }),
        Radar({ dataKey: "mobile", fill: "var(--color-mobile)" })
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
