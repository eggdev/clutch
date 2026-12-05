"use client"

import {
  Area,
  AreaChart,
  ChartTooltip,
  Grid,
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

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <LineChart data={data}>
        <Grid horizontal />
        <Line dataKey="revenue" showMarkers />
        <Line
          dataKey="cost"
          markers={{ radius: 4, strokeWidth: 0 }}
          showMarkers
          stroke="var(--chart-2)"
        />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
      <AreaChart aspectRatio="4 / 1" data={data}>
        <Grid horizontal />
        <Area
          dataKey="revenue"
          markers={{
            radius: 3,
            ringGap: 1,
            strokeWidth: 1.5,
            outlineWidth: 2,
            inactiveOpacity: 0.3,
            inactiveBlur: 1,
          }}
          showMarkers
        />
        <XAxis />
        <ChartTooltip />
      </AreaChart>
    </div>
  )
}
