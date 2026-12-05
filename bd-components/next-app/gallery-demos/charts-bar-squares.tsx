"use client"
import { useState } from "react"

import { BarChart, BarColumnTrack, BarSquares, BarXAxis, ChartTooltip } from "@/components/ui/charts"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]
const make = (base: number, amp: number, phase: number) =>
  months.map((name, i) => ({
    name,
    desktop: Math.round(base + Math.sin(i * 0.9 + phase) * amp + i * 12),
    mobile: Math.round(base * 0.6 + Math.cos(i * 0.7 + phase) * amp * 0.6 + i * 6),
  }))
const datasets = { base: make(300, 90, 0), shuffle: make(260, 120, 2) }
type Key = keyof typeof datasets

const buttons: Array<[string, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["replay", "Replay"],
]

export default function Demo() {
  const [key, setKey] = useState<Key>("base")
  const [replay, setReplay] = useState(0)
  return (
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
        squareSnap={{ squareGap: 3, groupGap: 4 }}
      >
        <BarColumnTrack groupGap={4} squareGap={3} />
        <BarSquares
          dataKey="desktop"
          gradientStops={[
            { offset: 0, color: "var(--chart-2)" },
            { offset: 1, color: "var(--chart-line-primary, var(--chart-1))" },
          ]}
          groupGap={4}
          squareGap={3}
          useGradient
        />
        <BarSquares dataKey="mobile" fill="var(--chart-2)" groupGap={4} squareGap={3} />
        <BarXAxis />
        <ChartTooltip />
      </BarChart>
    </div>
  )
}
