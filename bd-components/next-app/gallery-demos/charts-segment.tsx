"use client"

import {
  ChartTooltip,
  Grid,
  Line,
  LineChart,
  SegmentBackground,
  SegmentLineFrom,
  SegmentLineTo,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 28 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}))

export default function Demo() {
  return (
    <LineChart aspectRatio="3 / 1" data={data}>
      <Grid horizontal />
      <SegmentBackground />
      <SegmentLineFrom />
      <SegmentLineTo variant="gradient" />
      <Line dataKey="revenue" />
      <XAxis />
      <YAxis />
      <ChartTooltip />
    </LineChart>
  )
}
