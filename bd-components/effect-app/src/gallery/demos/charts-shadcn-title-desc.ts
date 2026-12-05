import { Bar, BarChart, CartesianGrid, Line, LineChart, Pie, PieChart, XAxis } from "@/components/ui/_charts/index"
import { ChartContainer, ChartTooltip } from "@/components/ui/chart"
import { stateless } from "../demo.ts"

const chartData = [
  { month: "Jan", desktop: 186, mobile: 80 },
  { month: "Feb", desktop: 305, mobile: 200 },
  { month: "Mar", desktop: 237, mobile: 120 },
  { month: "Apr", desktop: 73, mobile: 190 },
  { month: "May", desktop: 209, mobile: 130 },
  { month: "Jun", desktop: 214, mobile: 140 }
]

const pieData = [
  { browser: "chrome", visitors: 275, fill: "var(--color-chrome)" },
  { browser: "safari", visitors: 200, fill: "var(--color-safari)" },
  { browser: "firefox", visitors: 187, fill: "var(--color-firefox)" },
  { browser: "edge", visitors: 173, fill: "var(--color-edge)" }
]

const chartConfig = {
  desktop: { label: "Desktop", color: "var(--chart-1)" },
  mobile: { label: "Mobile", color: "var(--chart-2)" },
  chrome: { label: "Chrome", color: "var(--chart-1)" },
  safari: { label: "Safari", color: "var(--chart-2)" },
  firefox: { label: "Firefox", color: "var(--chart-3)" },
  edge: { label: "Edge", color: "var(--chart-4)" }
}

const cell = (h: any, title: string, chart: any) =>
  h.div.attr("class", "rounded-xl border p-4").children(h.div.attr("class", "mb-2 text-sm font-medium").children(title), chart)

export default stateless("ChartsShadcnTitleDescDemo", (h) =>
  h.div.attr("class", "grid grid-cols-3 gap-4").children(
    cell(
      h,
      "Title and desc",
      ChartContainer(h, {
        key: "cstd-a",
        config: chartConfig,
        className: "aspect-auto h-[220px] w-full",
        chart: BarChart(
          { accessibilityLayer: true, data: chartData, title: "Visitors by month", desc: "Desktop and mobile visitors for January to June" },
          [
            CartesianGrid({ vertical: false }),
            XAxis({ dataKey: "month", tickLine: false, axisLine: false, tickMargin: 8 }),
            ChartTooltip({}),
            Bar({ dataKey: "desktop", fill: "var(--color-desktop)", radius: 4 }),
            Bar({ dataKey: "mobile", fill: "var(--color-mobile)", radius: 4 })
          ]
        )
      })
    ),
    cell(
      h,
      "Title only",
      ChartContainer(h, {
        key: "cstd-b",
        config: chartConfig,
        className: "aspect-auto h-[220px] w-full",
        chart: LineChart({ data: chartData, margin: { left: 12, right: 12 }, title: "Desktop visitors" }, [
          CartesianGrid({ vertical: false }),
          XAxis({ dataKey: "month", tickLine: false, axisLine: false, tickMargin: 8 }),
          ChartTooltip({}),
          Line({ dataKey: "desktop", type: "monotone", stroke: "var(--color-desktop)", strokeWidth: 2, dot: false })
        ])
      })
    ),
    cell(
      h,
      "Desc only, pie",
      ChartContainer(h, {
        key: "cstd-c",
        config: chartConfig,
        className: "mx-auto aspect-square h-[220px]",
        chart: PieChart({ desc: "Share of visitors by browser" }, [
          ChartTooltip({}),
          Pie({ data: pieData, dataKey: "visitors", nameKey: "browser" })
        ])
      })
    )
  )
)
