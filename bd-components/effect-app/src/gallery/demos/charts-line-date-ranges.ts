import { stateless } from "../demo"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { computeWeekendRanges } from "@/components/ui/charts/date-ranges"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { Weekends } from "@/components/ui/charts/weekends"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 21 }, (_, i) => ({
  date: new Date(2025, 0, 6 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14)
}))

const fmt = (d: Date) => d.toISOString().slice(0, 16)

const calendar = computeWeekendRanges(new Date(2025, 0, 6), new Date(2025, 0, 26))
const centered = computeWeekendRanges(new Date(2025, 0, 6), new Date(2025, 0, 26), {
  align: "centered",
  weekendDays: [5, 6]
})

export default stateless("ChartsLineDateRangesDemo", (h: any) =>
  h.div.class("flex flex-col gap-4").children(
    LineChart(h, {
      key: "charts-line-date-ranges",
      aspectRatio: "3 / 1",
      data,
      children: [Grid({ horizontal: true }), Weekends({}), Line({ dataKey: "revenue" }), XAxis(), YAxis(), ChartTooltip()]
    }),
    h.div.class("grid grid-cols-2 gap-4 text-xs text-muted-foreground").children(
      h.ul.children(
        calendar.map((range) => h.li.key(`c-${fmt(range.start)}`).children(`calendar ${fmt(range.start)} to ${fmt(range.end)}`))
      ),
      h.ul.children(
        centered.map((range) => h.li.key(`m-${fmt(range.start)}`).children(`centered ${fmt(range.start)} to ${fmt(range.end)}`))
      )
    )
  )
)
