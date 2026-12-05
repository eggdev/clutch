"use client"
import { useState } from "react"

import {
  Candlestick,
  CandlestickChart,
  ChartLegend,
  ChartLegendHoverProvider,
  ChartTooltip,
  Grid,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const make = (phase: number) => {
  let price = 100
  return Array.from({ length: 24 }, (_, i) => {
    const open = price
    const close = open + Math.sin(i * 1.3 + phase) * 6 + Math.cos(i * 0.7) * 3
    const high = Math.max(open, close) + 2 + Math.abs(Math.sin(i * 2.1 + phase)) * 3
    const low = Math.min(open, close) - 2 - Math.abs(Math.cos(i * 1.7 + phase)) * 3
    price = close
    const r = (n: number) => Math.round(n * 100) / 100
    return { date: new Date(2025, 0, 1 + i), open: r(open), high: r(high), low: r(low), close: r(close) }
  })
}

const datasets = { base: make(0), shuffle: make(2.4) }
type Key = keyof typeof datasets

const legendItems = [
  { label: "Up", value: 14, color: "var(--chart-positive, var(--chart-2))" },
  { label: "Down", value: 10, color: "var(--chart-negative, var(--destructive))" },
]

const buttons: Array<[string, string]> = [
  ["base", "Base"],
  ["shuffle", "Shuffle"],
  ["replay", "Replay"],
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
        <CandlestickChart data={datasets[key]} revealSignature={String(replay)}>
          <Grid horizontal />
          <Candlestick />
          <XAxis />
          <YAxis />
          <ChartTooltip />
        </CandlestickChart>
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
