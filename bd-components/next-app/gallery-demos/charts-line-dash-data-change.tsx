"use client"
import { useState } from "react"

import { ChartTooltip, Grid, Line, LineChart, XAxis, YAxis } from "@/components/ui/charts"

const make = (count: number, base: number, amp: number, drift: number, phase: number) =>
  Array.from({ length: count }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    value: Math.round(base + Math.sin(i * 0.6 + phase) * amp + i * drift),
  }))

const datasets = {
  base: make(24, 900, 220, 14, 0),
  shuffle: make(24, 900, 260, 10, 2),
  rescale: make(24, 90000, 22000, 1400, 1),
  longer: make(40, 900, 220, 14, 0),
}

type Key = keyof typeof datasets

const buttons: Array<[Key, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["rescale", "Rescale"],
  ["longer", "Longer"],
]

export default function Demo() {
  const [key, setKey] = useState<Key>("base")
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        {buttons.map(([id, label]) => (
          <button
            className="rounded-md border border-border px-3 py-1 text-sm"
            key={id}
            onClick={() => setKey(id)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      <LineChart data={datasets[key]}>
        <Grid horizontal />
        <Line dataKey="value" dashFromIndex={16} />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
    </div>
  )
}
