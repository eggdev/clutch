"use client"
import { useState } from "react"

import {
  ChartLegend,
  ChartLegendHoverProvider,
  ChartTooltip,
  Grid,
  Legend,
  LegendItemComponent,
  LegendLabel,
  LegendMarker,
  LegendValue,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
  cost: Math.round(520 + Math.cos(i * 0.5) * 140 + i * 8),
}))

const legendItems = [
  { label: "Revenue", value: 1240, color: "var(--chart-line-primary, var(--chart-1))" },
  { label: "Cost", value: 760, color: "var(--chart-2)" },
]

export default function Demo() {
  const [hovered, setHovered] = useState<number | null>(null)
  return (
    <ChartLegendHoverProvider hoveredIndex={hovered} onHoverChange={setHovered}>
      <div className="flex flex-col gap-4">
        <LineChart aspectRatio="3 / 1" data={data}>
          <Grid horizontal />
          <Line dataKey="revenue" />
          <Line dataKey="cost" stroke="var(--chart-2)" />
          <XAxis />
          <YAxis />
          <ChartTooltip />
        </LineChart>
        <div className="flex gap-8">
          <ChartLegend
            className="w-64"
            hoveredIndex={hovered}
            items={legendItems}
            onHover={setHovered}
          />
          <Legend className="w-64" items={legendItems}>
            <LegendItemComponent className="flex items-center gap-2">
              <LegendMarker />
              <LegendLabel className="flex-1 text-sm font-medium" />
              <LegendValue />
            </LegendItemComponent>
          </Legend>
        </div>
      </div>
    </ChartLegendHoverProvider>
  )
}
