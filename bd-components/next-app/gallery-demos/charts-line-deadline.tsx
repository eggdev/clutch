"use client"

import {
  ChartTooltip,
  Deadline,
  Grid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}))

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <LineChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Deadline date={new Date(2025, 0, 18)} label="Due" />
        <Line dataKey="revenue" />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
      <LineChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Deadline
          color="var(--chart-3)"
          date={new Date(2025, 0, 10)}
          endDate={new Date(2025, 0, 22)}
          fillType="gradient"
          label="Window"
          labelPosition="bottom"
          strokeDasharray="4,4"
        />
        <Line dataKey="revenue" stroke="var(--chart-2)" />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
    </div>
  )
}
