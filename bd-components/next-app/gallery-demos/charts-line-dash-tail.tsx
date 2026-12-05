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
      <LineChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Line dashFromIndex={18} dataKey="revenue" />
        <Line
          dashArray="2,6"
          dashFromIndex={14}
          dataKey="cost"
          stroke="var(--chart-2)"
          strokeGradient={["var(--chart-2)", "var(--chart-4)"]}
        />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
      <AreaChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Area dashFromIndex={16} dataKey="revenue" />
        <XAxis />
        <ChartTooltip />
      </AreaChart>
    </div>
  )
}
