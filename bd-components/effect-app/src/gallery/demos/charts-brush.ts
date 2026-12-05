import { stateless } from "../demo"
import { Area } from "@/components/ui/charts/area"
import { AreaChart } from "@/components/ui/charts/area-chart"
import { ChartBrush } from "@/components/ui/charts/chart-brush"
import { ChartBrushLayout } from "@/components/ui/charts/chart-brush-layout"
import { ChartTooltip } from "@/components/ui/charts/tooltip/chart-tooltip"
import { Grid } from "@/components/ui/charts/grid"
import { Line } from "@/components/ui/charts/line"
import { LineChart } from "@/components/ui/charts/line-chart"
import { XAxis } from "@/components/ui/charts/x-axis"
import { YAxis } from "@/components/ui/charts/y-axis"

const data = Array.from({ length: 90 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  value: Math.round(1000 + Math.sin(i * 0.25) * 260 + Math.cos(i * 0.07) * 180 + i * 6)
}))

const initialSelection = { start: new Date(2025, 0, 21), end: new Date(2025, 1, 25) }

export default stateless("ChartsBrushDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    ChartBrushLayout(h, {
      key: "charts-brush-layout",
      className: "h-[380px]",
      data,
      enabled: true,
      height: 80,
      brushStrip: (lh, { onBrushSelectionChange }) =>
        AreaChart(lh, {
          key: "charts-brush-strip",
          aspectRatio: "",
          className: "h-full",
          data,
          margin: { top: 8, right: 40, bottom: 8, left: 40 },
          children: [
            Area({ dataKey: "value", showHighlight: false }),
            ChartBrush({ onSelectionChange: onBrushSelectionChange })
          ]
        }),
      children: (lh, { xDomain, xDomainSlotCount }) =>
        LineChart(lh, {
          key: "charts-brush-main",
          aspectRatio: "",
          className: "h-full",
          data,
          tweenYDomainOnXDomainChange: true,
          ...(xDomain ? { xDomain } : {}),
          ...(xDomainSlotCount === undefined ? {} : { xDomainSlotCount }),
          children: [Grid({ horizontal: true }), Line({ dataKey: "value" }), XAxis(), YAxis(), ChartTooltip()]
        })
    }) as never,
    AreaChart(h, {
      key: "charts-brush-pattern",
      aspectRatio: "",
      className: "h-[80px]",
      data,
      margin: { top: 8, right: 40, bottom: 8, left: 40 },
      children: [
        Area({ dataKey: "value", showHighlight: false }),
        ChartBrush({
          initialSelection,
          selectionPattern: { preset: "diagonal", color: "var(--chart-1)", opacity: 0.35 }
        })
      ]
    }) as never
  )
)
