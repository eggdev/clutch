"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Band, ChartTooltip, Grid, Line, LineChart, XAxis, YAxis } from "@/components/ui/charts"

const rows = (scale: number, phase: number) =>
  Array.from({ length: 24 }, (_, i) => {
    const value = Math.round((900 + Math.sin(i * 0.6 + phase) * 220 + i * 14) * scale)
    const spread = Math.round((90 + 40 * Math.sin(i * 0.9)) * scale)
    return { date: new Date(2025, 0, 1 + i), value, upper: value + spread, lower: value - spread }
  })

const datasets = [rows(1, 0), rows(2.4, 1.2)]

export default function Demo() {
  const [dataset, setDataset] = useState(0)
  return (
    <div className="flex flex-col gap-4">
      <LineChart data={datasets[dataset] as never}>
        <Grid horizontal />
        <Band
          fadeEdges="right"
          fillOpacity={0.3}
          fillType="gradient"
          label="Range"
          lowerKey="lower"
          upperKey="upper"
          upperStroke={{ strokeDasharray: "4,3" }}
        />
        <Line dataKey="value" />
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
