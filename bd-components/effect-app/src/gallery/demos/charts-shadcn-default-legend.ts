import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, Svg, XAxis } from "@/components/ui/_charts/index"
import { ChartContainer, ChartLegend, ChartTooltip } from "@/components/ui/chart"

const chartData = [
  { month: "January", desktop: 186, mobile: 80, tablet: 40, watch: 20 },
  { month: "February", desktop: 305, mobile: 200, tablet: 90, watch: 35 },
  { month: "March", desktop: 237, mobile: 120, tablet: 60, watch: 25 },
  { month: "April", desktop: 73, mobile: 190, tablet: 80, watch: 30 },
  { month: "May", desktop: 209, mobile: 130, tablet: 50, watch: 15 },
  { month: "June", desktop: 214, mobile: 140, tablet: 70, watch: 28 }
]

const chartConfig = {
  desktop: { label: "Desktop", color: "var(--chart-1)" },
  mobile: { label: "Mobile", color: "var(--chart-2)" },
  tablet: { label: "Tablet", color: "var(--chart-3)" },
  watch: { label: "Watch", color: "var(--chart-4)" }
}

const cell = (h: any, title: string, chart: any) =>
  h.div.attr("class", "rounded-xl border p-4").children(h.div.attr("class", "mb-2 text-sm font-medium").children(title), chart)

const axis = XAxis({ dataKey: "month", tickLine: false, axisLine: false, tickMargin: 8, tickFormatter: (value: string) => value.slice(0, 3) })

const STAR = "M16 2l4.4 9.2 10 1.2-7.4 6.9 2 10L16 24.2 7 29.3l2-10L1.6 12.4l10-1.2z"

const series = ["desktop", "mobile", "tablet"]

const Message = UiSchema.TaggedEnum({
  Toggled: { key: Schema.String },
  Entered: { key: Schema.String },
  Left: {}
})

export default Html.component({
  name: "ChartsShadcnDefaultLegendDemo",
  model: Schema.Struct({ hidden: Schema.Array(Schema.String), active: Schema.NullOr(Schema.String) }),
  message: Message
}).make({
  init: () => ({ hidden: [] as ReadonlyArray<string>, active: null as string | null }),
  update: {
    Toggled: ($, { key }) =>
      $.evolve({ hidden: $.model.hidden.includes(key) ? $.model.hidden.filter((k) => k !== key) : [...$.model.hidden, key] }),
    Entered: ($, { key }) => $.evolve({ active: key }),
    Left: ($) => $.evolve({ active: null })
  },
  view: (h: any, model) =>
    h.div.attr("class", "grid grid-cols-2 gap-4").children(
      cell(
        h,
        "Default legend",
        ChartContainer(h, {
          key: "csl-a",
          config: chartConfig,
          className: "aspect-auto h-[170px] w-full",
          chart: AreaChart({ accessibilityLayer: true, data: chartData, margin: { left: 12, right: 12 } }, [
            CartesianGrid({ vertical: false }),
            axis,
            ChartTooltip({}),
            Area({ dataKey: "mobile", type: "natural", fill: "var(--color-mobile)", fillOpacity: 0.4, stroke: "var(--color-mobile)", stackId: "a" }),
            Area({ dataKey: "desktop", type: "natural", fill: "var(--color-desktop)", fillOpacity: 0.4, stroke: "var(--color-desktop)", stackId: "a" }),
            ChartLegend({})
          ])
        })
      ),
      cell(
        h,
        "Circle icons, top right, formatter",
        ChartContainer(h, {
          key: "csl-b",
          config: chartConfig,
          className: "aspect-auto h-[170px] w-full",
          chart: BarChart({ data: chartData }, [
            CartesianGrid({ vertical: false }),
            axis,
            Bar({ dataKey: "desktop", fill: "var(--color-desktop)", radius: 4 }),
            Bar({ dataKey: "mobile", fill: "var(--color-mobile)", radius: 4 }),
            Bar({ dataKey: "tablet", name: "Tablet (hidden)", fill: "var(--color-tablet)", hide: true }),
            ChartLegend({ iconType: "circle", verticalAlign: "top", align: "right", formatter: (value: any) => String(value).toUpperCase() })
          ])
        })
      ),
      cell(
        h,
        "Vertical, diamond icons",
        ChartContainer(h, {
          key: "csl-c",
          config: chartConfig,
          className: "aspect-auto h-[170px] w-full",
          chart: LineChart({ data: chartData, margin: { left: 12, right: 12 } }, [
            CartesianGrid({ vertical: false }),
            axis,
            Line({ dataKey: "desktop", type: "monotone", stroke: "var(--color-desktop)", strokeWidth: 2, dot: false }),
            Line({ dataKey: "mobile", type: "monotone", stroke: "var(--color-mobile)", strokeWidth: 2, dot: false }),
            ChartLegend({ iconType: "diamond", layout: "vertical", align: "right", verticalAlign: "middle" })
          ])
        })
      ),
      cell(
        h,
        "Symbol and line icons per series",
        ChartContainer(h, {
          key: "csl-d",
          config: chartConfig,
          className: "aspect-auto h-[170px] w-full",
          chart: BarChart({ data: chartData }, [
            CartesianGrid({ vertical: false }),
            axis,
            Bar({ dataKey: "desktop", stackId: "a", fill: "var(--color-desktop)", legendType: "triangle" }),
            Bar({ dataKey: "mobile", stackId: "a", fill: "var(--color-mobile)", legendType: "cross" }),
            Bar({ dataKey: "tablet", stackId: "a", fill: "var(--color-tablet)", legendType: "star" }),
            Bar({ dataKey: "watch", stackId: "a", fill: "var(--color-watch)", legendType: "wye" }),
            ChartLegend({})
          ])
        })
      ),
      cell(
        h,
        "Click toggles a series, hover dims the others",
        ChartContainer(h, {
          key: "csl-e",
          config: chartConfig,
          className: "aspect-auto h-[170px] w-full",
          chart: BarChart({ data: chartData }, [
            CartesianGrid({ vertical: false }),
            axis,
            ...series.map((key) =>
              Bar({
                dataKey: key,
                fill: `var(--color-${key})`,
                radius: 4,
                hide: model.hidden.includes(key),
                fillOpacity: model.active !== null && model.active !== key ? 0.3 : 1,
                isAnimationActive: false
              })
            ),
            ChartLegend({
              onClick: (entry: any) => Message.Toggled({ key: String(entry.dataKey) }),
              onMouseEnter: (entry: any) => Message.Entered({ key: String(entry.dataKey) }),
              onMouseLeave: () => Message.Left()
            })
          ])
        })
      ),
      cell(
        h,
        "Custom payload with a legendIcon",
        ChartContainer(h, {
          key: "csl-f",
          config: chartConfig,
          className: "aspect-auto h-[170px] w-full",
          chart: BarChart({ data: chartData }, [
            CartesianGrid({ vertical: false }),
            axis,
            Bar({ dataKey: "desktop", fill: "var(--color-desktop)", radius: 4 }),
            Bar({ dataKey: "mobile", fill: "var(--color-mobile)", radius: 4 }),
            ChartLegend({
              payload: [
                {
                  value: "Desktop",
                  type: "square",
                  color: "var(--color-desktop)",
                  legendIcon: (entry: any) => Svg((g: any) => g.path.attrs({ d: STAR, fill: entry.color }))
                },
                { value: "Mobile", type: "square", color: "var(--color-mobile)" }
              ]
            })
          ])
        })
      )
    )
})
