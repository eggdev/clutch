"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Bar,
  BarChart,
  BarXAxis,
  BarYAxis,
  ChartTooltip,
  Deadline,
  Grid,
  ReferenceArea,
  TrendLine,
  Weekends,
} from "@/components/ui/charts"

const rows = (base: number, slope: number, phase: number) =>
  Array.from({ length: 12 }, (_, i) => ({
    date: new Date(2025, 0, 2 + i),
    value: Math.round(base + i * slope + Math.sin(i * 0.9 + phase) * 70),
  }))

const datasets = [rows(180, 14, 0), rows(420, -18, 1.6)]

export default function Demo() {
  const [dataset, setDataset] = useState(0)
  return (
    <div className="flex flex-col gap-4">
      <Button className="w-fit" onClick={() => setDataset((n) => (n + 1) % datasets.length)} size="sm" variant="outline">
        Change data
      </Button>
      <BarChart aspectRatio="3 / 1" data={datasets[dataset]} xDataKey="date">
        <Grid horizontal />
        <ReferenceArea axisLabelColor="var(--chart-3)" y1={150} y2={250} />
        <Weekends />
        <Deadline date={new Date(2025, 0, 10)} label="Deadline" />
        <TrendLine dataKey="value" gradientEnd="var(--chart-3)" strokeStyle="gradient" />
        <Bar dataKey="value" />
        <BarXAxis />
        <ChartTooltip />
      </BarChart>
      <BarChart
        aspectRatio="3 / 1"
        data={datasets[dataset]}
        margin={{ left: 80 }}
        orientation="horizontal"
        xDataKey="date"
      >
        <Grid horizontal={false} vertical />
        <Weekends fillType="solid" />
        <Deadline date={new Date(2025, 0, 10)} />
        <TrendLine dataKey="value" stroke="var(--chart-2)" />
        <Bar dataKey="value" />
        <BarYAxis />
        <ChartTooltip />
      </BarChart>
    </div>
  )
}
