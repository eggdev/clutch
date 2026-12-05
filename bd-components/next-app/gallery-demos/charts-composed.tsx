"use client"
import { useState } from "react"

import {
  ChartLegend,
  ChartLegendHoverProvider,
  ChartTooltip,
  ComposedChart,
  Grid,
  Line,
  SeriesBar,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 10 }, (_, i) => ({
  date: new Date(2025, i, 1),
  desktop: Math.round(300 + Math.sin(i * 0.8) * 90 + i * 14),
  mobile: Math.round(180 + Math.cos(i * 0.6) * 60 + i * 8),
  trend: Math.round(260 + i * 22),
}))

const legendItems = [
  { label: "Desktop", value: 2840, color: "var(--chart-line-primary, var(--chart-1))" },
  { label: "Mobile", value: 1760, color: "var(--chart-2)" },
  { label: "Trend", value: 1200, color: "var(--chart-3)" },
]

const buttons: Array<[string, string]> = [
  ["grouped", "Grouped"],
  ["stacked", "Stacked"],
  ["replay", "Replay"],
]

export default function Demo() {
  const [key, setKey] = useState("grouped")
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
              onClick={() => (id === "replay" ? setReplay((n) => n + 1) : setKey(id))}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        <ComposedChart
          data={data}
          revealSignature={String(replay)}
          stackGap={2}
          stacked={key === "stacked"}
        >
          <Grid horizontal />
          <SeriesBar dataKey="desktop" />
          <SeriesBar dataKey="mobile" fill="var(--chart-2)" />
          <Line dataKey="trend" stroke="var(--chart-3)" />
          <XAxis />
          <YAxis />
          <ChartTooltip />
        </ComposedChart>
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
