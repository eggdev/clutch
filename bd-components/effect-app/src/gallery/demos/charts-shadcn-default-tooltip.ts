import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "@/components/ui/_charts/index"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { stateless } from "../demo.ts"

const chartData = [
  { day: 1, running: 450, swimming: 300 },
  { day: 2, running: 380, swimming: 420 },
  { day: 3, running: 520, swimming: 120 },
  { day: 4, running: 140, swimming: 550 },
  { day: 5, running: 600, swimming: 350 },
  { day: 6, running: 480, swimming: 400 }
]

const chartConfig = {
  running: { label: "Running", color: "var(--chart-1)" },
  swimming: { label: "Swimming", color: "var(--chart-2)" }
}

export default stateless("ChartsShadcnDefaultTooltipDemo", (h) =>
  h.div.attr("class", "grid grid-cols-2 gap-4").children(
    h.div.attr("class", "rounded-xl border p-4").children(
      h.div.attr("class", "mb-2 text-sm font-medium").children("Default tooltip"),
      ChartContainer(h, {
        key: "cstt-a",
        config: chartConfig,
        className: "aspect-auto h-[220px] w-full",
        chart: BarChart({ accessibilityLayer: true, data: chartData }, [
          CartesianGrid({ vertical: false }),
          XAxis({ dataKey: "day", tickLine: false, axisLine: false, tickMargin: 8 }),
          ChartTooltip({}),
          Bar({ dataKey: "running", fill: "var(--color-running)", radius: 4 }),
          Bar({ dataKey: "swimming", fill: "var(--color-swimming)", radius: 4 })
        ])
      })
    ),
    h.div.attr("class", "rounded-xl border p-4").children(
      h.div.attr("class", "mb-2 text-sm font-medium").children("Formatters and styles"),
      ChartContainer(h, {
        key: "cstt-b",
        config: chartConfig,
        className: "aspect-auto h-[220px] w-full",
        chart: LineChart({ data: chartData, margin: { left: 12, right: 12 } }, [
          CartesianGrid({ vertical: false }),
          XAxis({ dataKey: "day", tickLine: false, axisLine: false, tickMargin: 8 }),
          YAxis({ hide: true }),
          ChartTooltip({
            separator: " = ",
            labelFormatter: (label: any) => `Day ${label}`,
            formatter: (value: any, name: any) => [`${value} km`, String(name).toUpperCase()],
            itemStyle: { fontWeight: 600 },
            contentStyle: { borderRadius: 8, padding: 8 },
            labelStyle: { fontSize: 11, marginBottom: 2 },
            wrapperStyle: { zIndex: 10 }
          }),
          Line({ dataKey: "running", type: "monotone", stroke: "var(--color-running)", strokeWidth: 2, dot: false }),
          Line({ dataKey: "swimming", type: "monotone", stroke: "var(--color-swimming)", strokeWidth: 2, dot: false })
        ])
      })
    )
  )
)
