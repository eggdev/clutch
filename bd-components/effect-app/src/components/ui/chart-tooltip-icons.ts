import { Bar, BarChart, XAxis } from "./_charts/index.ts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"
import { Footprints, Icon, Waves } from "@/lib/icons"

const chartData = [
  { date: "2024-07-15", running: 450, swimming: 300 },
  { date: "2024-07-16", running: 380, swimming: 420 },
  { date: "2024-07-17", running: 520, swimming: 120 },
  { date: "2024-07-18", running: 140, swimming: 550 },
  { date: "2024-07-19", running: 600, swimming: 350 },
  { date: "2024-07-20", running: 480, swimming: 400 }
]

const chartConfig = {
  running: {
    label: "Running",
    color: "var(--chart-1)",
    icon: (h: any) => Icon(h, Footprints)
  },
  swimming: {
    label: "Swimming",
    color: "var(--chart-2)",
    icon: (h: any) => Icon(h, Waves)
  }
}

export const ChartTooltipIcons = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Tooltip - Icons"),
      CardDescription(h).children("Tooltip with icons.")
    ),
    CardContent(h).children(
      ChartContainer(h, {
        key: options.key,
        config: chartConfig,
        chart: BarChart({ accessibilityLayer: true, data: chartData }, [
          XAxis({
            dataKey: "date",
            tickLine: false,
            tickMargin: 10,
            axisLine: false,
            tickFormatter: (value) => {
              return new Date(value).toLocaleDateString("en-US", {
                weekday: "short"
              })
            }
          }),
          Bar({ dataKey: "running", stackId: "a", fill: "var(--color-running)", radius: [0, 0, 4, 4] }),
          Bar({ dataKey: "swimming", stackId: "a", fill: "var(--color-swimming)", radius: [4, 4, 0, 0] }),
          ChartTooltip({ content: ChartTooltipContent({ hideLabel: true }), cursor: false })
        ])
      })
    )
  )
