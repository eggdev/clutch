import { stateless } from "../demo"
import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { ChartLegendHoverProvider } from "@/components/ui/charts/chart-legend-hover"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { Legend, LegendItem, LegendLabel, LegendMarker, LegendValue } from "@/components/ui/charts/legend"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
  cost: Math.round(520 + Math.cos(i * 0.5) * 140 + i * 8)
}))

const legendItems = [
  { label: "Revenue", value: 1240, color: "var(--chart-line-primary, var(--chart-1))" },
  { label: "Cost", value: 760, color: "var(--chart-2)" }
]

export default stateless("ChartsLegendHoverDemo", (h: any) =>
  ChartLegendHoverProvider(h, {
    key: "charts-legend-hover",
    view: (hover) =>
      h.div.class("flex flex-col gap-4").children(
        LineChart(h, {
          key: "charts-legend-hover-chart",
          aspectRatio: "3 / 1",
          data,
          legendHoveredIndex: hover.hoveredIndex,
          children: [
            Grid({ horizontal: true }),
            Line({ dataKey: "revenue" }),
            Line({ dataKey: "cost", stroke: "var(--chart-2)" }),
            XAxis(),
            YAxis(),
            ChartTooltip()
          ]
        }),
        h.div.class("flex gap-8").children(
          ChartLegend(h, { items: legendItems, hover, className: "w-64" }),
          Legend(h, {
            key: "charts-legend-hover-uncontrolled",
            className: "w-64",
            items: legendItems,
            item: (hh, ctx) =>
              LegendItem(hh, ctx, {
                className: "flex items-center gap-2",
                children: [
                  LegendMarker(hh, ctx),
                  LegendLabel(hh, ctx, { className: "flex-1 text-sm font-medium" }),
                  LegendValue(hh, ctx)
                ]
              })
          })
        )
      )
  })
)
