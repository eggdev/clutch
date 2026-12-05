"use client"

import {
  buildProjectionPath,
  ChartTooltip,
  Grid,
  Line,
  LineChart,
  ProjectionLine,
  ProjectionLineEndMarker,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 20 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 140 + i * 24),
}))

const autoPath = buildProjectionPath({ sourceData: data, seriesKey: "revenue", mode: "auto", horizonPoints: 8 })
const targetPath = buildProjectionPath({ sourceData: data, seriesKey: "revenue", mode: "target", horizonPoints: 8, endValue: 1700 })

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <LineChart data={data}>
        <Grid horizontal />
        <Line dataKey="revenue" />
        <ProjectionLine data={autoPath} />
        <ProjectionLineEndMarker data={autoPath} />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
      <LineChart data={data}>
        <Grid horizontal />
        <Line dataKey="revenue" />
        <ProjectionLine curveKind="bezier" data={targetPath} strokeDasharray="2,5" strokeStyle="gradient" />
        <ProjectionLineEndMarker data={targetPath} stroke="var(--chart-5)" />
        <XAxis />
        <YAxis />
      </LineChart>
    </div>
  )
}
