"use client"
import { useState } from "react"

import {
  Area,
  AreaChart,
  ChartLegend,
  ChartLegendHoverProvider,
  ChartTooltip,
  Grid,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  visitors: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
  signups: Math.round(420 + Math.cos(i * 0.5) * 120 + i * 9),
}))

const legendItems = [
  { label: "Visitors", value: 1240, color: "var(--chart-line-primary, var(--chart-1))" },
  { label: "Signups", value: 640, color: "var(--chart-2)" },
]

export default function Demo() {
  const [hovered, setHovered] = useState<number | null>(null)
  return (
    <ChartLegendHoverProvider hoveredIndex={hovered} onHoverChange={setHovered}>
      <div className="flex flex-col gap-4">
        <AreaChart data={data}>
          <Grid horizontal />
          <Area dataKey="visitors" />
          <Area dataKey="signups" fill="var(--chart-2)" />
          <XAxis />
          <YAxis />
          <ChartTooltip />
        </AreaChart>
        <ChartLegend
          className="w-64"
          hoveredIndex={hovered}
          items={legendItems}
          onHover={setHovered}
        />
      </div>
    </ChartLegendHoverProvider>
  )
}
