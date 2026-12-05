"use client"

import {
  Background,
  ChartTooltip,
  Line,
  LineChart,
  XAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}))

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <LineChart aspectRatio="3 / 1" data={data}>
        <Background />
        <Line dataKey="revenue" />
        <XAxis />
        <ChartTooltip />
      </LineChart>
      <LineChart aspectRatio="3 / 1" data={data}>
        <Background
          fadeVertical={false}
          opacity={0.8}
          pattern="dots"
          scale={1.5}
        />
        <Line dataKey="revenue" stroke="var(--chart-2)" />
        <XAxis />
        <ChartTooltip />
      </LineChart>
    </div>
  )
}
