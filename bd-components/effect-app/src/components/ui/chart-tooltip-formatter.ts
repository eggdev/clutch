import { Bar, BarChart, XAxis } from "./_charts/index.ts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card.ts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "./chart.ts"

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
    color: "var(--chart-1)"
  },
  swimming: {
    label: "Swimming",
    color: "var(--chart-2)"
  }
}

export const ChartTooltipFormatter = (h: any, options: { readonly key?: string | undefined } = {}) =>
  Card(h).children(
    CardHeader(h).children(
      CardTitle(h).children("Tooltip - Formatter"),
      CardDescription(h).children("Tooltip with custom formatter .")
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
          ChartTooltip({
            content: ChartTooltipContent({
              hideLabel: true,
              formatter: (value: number, name: string) =>
                h.div.attr("class", "flex min-w-[8.125rem] items-center text-xs text-muted-foreground").children(
                  chartConfig[name as keyof typeof chartConfig]?.label || name,
                  h.div.attr("class", "ml-auto flex items-baseline gap-0.5 font-mono font-medium text-foreground tabular-nums").children(
                    value,
                    h.span.attr("class", "font-normal text-muted-foreground").children("kcal")
                  )
                )
            }),
            cursor: false
          })
        ])
      })
    )
  )
