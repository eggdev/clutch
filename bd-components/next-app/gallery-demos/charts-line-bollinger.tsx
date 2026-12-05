"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Band, ChartTooltip, Grid, Line, LineChart, withBollingerBands, XAxis, YAxis } from "@/components/ui/charts"

const prices = (scale: number, phase: number) =>
  withBollingerBands(
    Array.from({ length: 48 }, (_, i) => ({
      date: new Date(2025, 0, 1 + i),
      price: Math.round((100 + Math.sin(i * 0.35 + phase) * 14 + Math.sin(i * 1.7) * 5 + i * 0.4) * scale * 10) / 10
    })),
    { dataKey: "price", period: 10, minPeriods: 1 }
  )

const datasets = [prices(1, 0), prices(1.6, 2.2)]

export default function Demo() {
  const [dataset, setDataset] = useState(0)
  return (
    <div className="flex flex-col gap-4">
      <LineChart data={datasets[dataset] as never}>
        <Grid horizontal />
        <Band fillOpacity={0.18} label="Bollinger" lowerKey="priceLower" upperKey="priceUpper" />
        <Line dataKey="priceSma" stroke="var(--chart-2)" strokeWidth={1.5} />
        <Line dataKey="price" />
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
