"use client"
import { useState } from "react"

import {
  ChartLegend,
  ChartLegendHoverProvider,
  ChartTooltip,
  Grid,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const make = (count: number, base: number, amp: number, phase: number) =>
  Array.from({ length: count }, (_, i) => ({
    date: new Date(2025, 0, 1 + i),
    alpha: Math.round(base + Math.sin(i * 0.9 + phase) * amp + i * 6),
    beta: Math.round(base * 0.6 + Math.cos(i * 0.7 + phase) * amp * 0.8 + i * 3),
  }))

const datasets = {
  base: make(24, 500, 140, 0),
  shuffle: make(24, 500, 180, 2),
  rescale: make(24, 5000, 1400, 1),
}

type Key = keyof typeof datasets

const buttons: Array<[Key, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["rescale", "Rescale"],
]

const legendItems = [
  { label: "Alpha", value: 540, color: "var(--chart-1)" },
  { label: "Beta", value: 320, color: "var(--chart-2)" },
]

export default function Demo() {
  const [key, setKey] = useState<Key>("base")
  const [hovered, setHovered] = useState<number | null>(null)
  return (
    <ChartLegendHoverProvider hoveredIndex={hovered} onHoverChange={setHovered}>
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
        <ScatterChart aspectRatio="3 / 1" data={datasets[key]}>
          <Grid horizontal />
          <Scatter dataKey="alpha" />
          <Scatter dataKey="beta" radius={4} strokeWidth={2} />
          <XAxis />
          <YAxis />
          <ChartTooltip />
        </ScatterChart>
        <ChartLegend
          className="w-64"
          hoveredIndex={hovered}
          items={legendItems}
          onHover={setHovered}
        />
      </div>
    </ChartLegendHoverProvider>
  )
}
