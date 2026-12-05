"use client"
import { useState } from "react"

import {
  Bar,
  BarChart,
  BarXAxis,
  ChartLegend,
  ChartLegendHoverProvider,
  ChartTooltip,
  Grid,
} from "@/components/ui/charts"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]

const make = (base: number, amp: number, phase: number) =>
  months.map((name, i) => ({
    name,
    desktop: Math.round(base + Math.sin(i * 0.9 + phase) * amp + i * 12),
    mobile: Math.round(base * 0.6 + Math.cos(i * 0.7 + phase) * amp * 0.6 + i * 6),
    tablet: Math.round(base * 0.3 + Math.sin(i * 0.5 + phase) * amp * 0.3 + i * 3),
  }))

const datasets = { base: make(300, 90, 0), shuffle: make(260, 120, 2) }
type Key = keyof typeof datasets

const buttons: Array<[string, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["replay", "Replay"],
]

const legendItems = [
  { label: "Desktop", value: 2840, color: "var(--chart-line-primary, var(--chart-1))" },
  { label: "Mobile", value: 1760, color: "var(--chart-2)" },
  { label: "Tablet", value: 920, color: "var(--chart-3)" },
]

export default function Demo() {
  const [key, setKey] = useState<Key>("base")
  const [replay, setReplay] = useState(0)
  const [hovered, setHovered] = useState<number | null>(null)
  return (
    <ChartLegendHoverProvider hoveredIndex={hovered} onHoverChange={setHovered}>
      <div className="flex flex-col gap-4">
        <div className="flex gap-2">
          {buttons.map(([id, label]) => (
            <button
              className="rounded-md border border-border px-3 py-1 text-sm"
              key={id}
              onClick={() => (id === "replay" ? setReplay((n) => n + 1) : setKey(id as Key))}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        <BarChart
          data={datasets[key]}
          revealSignature={String(replay)}
          stackGap={2}
          stacked
        >
          <Grid horizontal />
          <Bar dataKey="desktop" />
          <Bar dataKey="mobile" fill="var(--chart-2)" />
          <Bar dataKey="tablet" fill="var(--chart-3)" />
          <BarXAxis />
          <ChartTooltip />
        </BarChart>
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
