import { stateless } from "../demo"
import { ChartLegend } from "@/components/ui/charts/chart-legend"
import { ChartLegendHoverProvider } from "@/components/ui/charts/chart-legend-hover"
import { Legend, LegendItem, LegendLabel, LegendMarker, LegendProgress, LegendValue } from "@/components/ui/charts/legend"

const items = [
  { label: "Direct", value: 420, maxValue: 600, color: "var(--chart-1)" },
  { label: "Referral", value: 260, maxValue: 600, color: "var(--chart-2)" },
  { label: "Organic", value: 580, maxValue: 600, color: "var(--chart-3)" }
]

export default stateless("ChartsLegendProgressDemo", (h: any) =>
  h.div.class("flex w-80 flex-col gap-8").children(
    Legend(h, {
      key: "charts-legend-progress-uncontrolled",
      items,
      title: "Uncontrolled legend",
      item: (hh, ctx) =>
        LegendItem(hh, ctx, {
          className: "flex flex-col gap-1.5",
          children: [
            hh.div.key("row").class("flex items-center gap-2").children(
              LegendMarker(hh, ctx),
              LegendLabel(hh, ctx, { className: "flex-1 text-sm font-medium" }),
              LegendValue(hh, ctx, { showPercentage: true })
            ),
            LegendProgress(hh, ctx)
          ]
        })
    }),
    ChartLegendHoverProvider(h, {
      key: "charts-legend-progress-chart",
      view: (hover) => ChartLegend(h, { items, hover, showProgress: true, title: "Chart legend" })
    })
  )
)
