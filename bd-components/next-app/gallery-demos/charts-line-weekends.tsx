"use client"

import {
  ChartTooltip,
  Grid,
  Line,
  LineChart,
  Weekends,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 28 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}))

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <LineChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Weekends />
        <Line dataKey="revenue" />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
      <LineChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Weekends align="centered" fill="var(--chart-2)" fillType="solid" weekendDays={[5, 6]} />
        <Line dataKey="revenue" stroke="var(--chart-2)" />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
    </div>
  )
}
