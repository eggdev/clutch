"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { ChartTooltip, Grid, Line, LineChart, TrendLine, XAxis, YAxis } from "@/components/ui/charts"

const rows = (slope: number, phase: number, base: number) =>
  Array.from({ length: 30 }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    value: Math.round(base + i * slope + Math.sin(i * 0.8 + phase) * 90 + Math.cos(i * 2.1) * 35),
    cost: Math.round(base * 0.6 + i * slope * 0.4 + Math.cos(i * 0.5 + phase) * 60)
  }))

const datasets = [rows(14, 0, 700), rows(-9, 1.4, 1500)]

export default function Demo() {
  const [dataset, setDataset] = useState(0)
  return (
    <div className="flex flex-col gap-4">
      <LineChart data={datasets[dataset] as never}>
        <Grid horizontal />
        <Line dataKey="value" />
        <Line dataKey="cost" stroke="var(--chart-2)" />
        <TrendLine dataKey="value" fadeEdges gradientEnd="var(--chart-3)" strokeStyle="gradient" />
        <TrendLine dataKey="cost" stroke="var(--chart-2)" strokeWidth={1.5} />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
      <Button className="w-fit" onClick={() => setDataset((d) => (d + 1) % datasets.length)} size="sm" variant="outline">
        Change data
      </Button>
    </div>
  )
}
