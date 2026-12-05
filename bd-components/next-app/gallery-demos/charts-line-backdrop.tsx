"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { ChartTooltip, Grid, Line, LineBackdrop, LineChart, XAxis, YAxis } from "@/components/ui/charts"

const rows = (scale: number, phase: number) =>
  Array.from({ length: 28 }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    value: Math.round((600 + Math.sin(i * 0.45 + phase) * 260 + i * 12) * scale)
  }))

const datasets = [rows(1, 0), rows(1.9, 1.7)]

export default function Demo() {
  const [dataset, setDataset] = useState(0)
  return (
    <div className="flex flex-col gap-4">
      <LineChart data={datasets[dataset] as never}>
        <Grid horizontal />
        <LineBackdrop dataKey="value" side="above" />
        <Line dataKey="value" />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
      <Button className="w-fit" onClick={() => setDataset((d) => (d + 1) % datasets.length)} size="sm" variant="outline">
        Change data
      </Button>
      <LineChart data={datasets[dataset] as never}>
        <Grid horizontal />
        <LineBackdrop dataKey="value" side="below">
          <rect fill="var(--chart-2)" fillOpacity="0.25" height="2000" width="2000" x="0" y="0" />
        </LineBackdrop>
        <Line dataKey="value" />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
    </div>
  )
}
