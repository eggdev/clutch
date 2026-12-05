"use client"

import {
  Area,
  AreaChart,
  ChartTooltip,
  Grid,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  visitors: Math.round(9000 + Math.sin(i * 0.6) * 2200 + i * 140),
  signups: Math.round(4200 + Math.cos(i * 0.5) * 1200 + i * 90),
}))

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <AreaChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Area dataKey="visitors" showValue />
        <Area
          dataKey="signups"
          fill="var(--chart-2)"
          showValue
          stroke="var(--chart-2)"
          valueLabelMaxCount={4}
        />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </AreaChart>
      <AreaChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Area
          dataKey="visitors"
          fadeEdges
          fadeValueLabels
          showValue
          valueLabelColor="var(--foreground)"
          valueLabelFormatter={(value) => `${(value / 1000).toFixed(1)}k`}
          valueLabelMinCount={6}
        />
        <XAxis />
        <ChartTooltip />
      </AreaChart>
    </div>
  )
}
