import { stateless } from "../demo"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Deadline } from "@/components/ui/charts/deadline"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14)
}))

export default stateless("ChartsLineDeadlineDemo", (h: any) =>
  h.div.class("flex flex-col gap-4").children(
    LineChart(h, {
      key: "charts-line-deadline-a",
      aspectRatio: "3 / 1",
      data,
      children: [
        Grid({ horizontal: true }),
        Deadline({ date: new Date(2025, 0, 18), label: "Due" }),
        Line({ dataKey: "revenue" }),
        XAxis(),
        YAxis(),
        ChartTooltip()
      ]
    }),
    LineChart(h, {
      key: "charts-line-deadline-b",
      aspectRatio: "3 / 1",
      data,
      children: [
        Grid({ horizontal: true }),
        Deadline({
          color: "var(--chart-3)",
          date: new Date(2025, 0, 10),
          endDate: new Date(2025, 0, 22),
          fillType: "gradient",
          label: "Window",
          labelPosition: "bottom",
          strokeDasharray: "4,4"
        }),
        Line({ dataKey: "revenue", stroke: "var(--chart-2)" }),
        XAxis(),
        YAxis(),
        ChartTooltip()
      ]
    })
  )
)
