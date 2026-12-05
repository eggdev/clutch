"use client"

import { ChartTooltip, Grid, Line, LineChart, ReferenceArea, XAxis, YAxis } from "@/components/ui/charts"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}))

export default function Demo() {
  return (
    <LineChart data={data}>
      <Grid horizontal />
      <ReferenceArea axisLabelColor="var(--chart-2)" markerColor="var(--chart-2)" showMarkers y1={1000} y2={1200} />
      <ReferenceArea fadeEdges={false} pattern="diagonal" strokeStyle="solid" y1={700} y2={850} />
      <Line dataKey="revenue" />
      <XAxis />
      <YAxis />
      <ChartTooltip />
    </LineChart>
  )
}
