"use client"
import { useState } from "react"

import { ChartLegend, RadarArea, RadarAxis, RadarChart, RadarGrid, RadarLabels } from "@/components/ui/charts"

const metrics = [
  { key: "speed", label: "Speed" },
  { key: "power", label: "Power" },
  { key: "range", label: "Range" },
  { key: "cost", label: "Cost" },
  { key: "safety", label: "Safety" },
]

const datasets = {
  base: [
    { label: "Alpha", color: "var(--chart-1)", values: { speed: 80, power: 60, range: 70, cost: 40, safety: 90 } },
    { label: "Beta", color: "var(--chart-2)", values: { speed: 50, power: 85, range: 40, cost: 70, safety: 55 } },
    { label: "Gamma", color: "var(--chart-3)", values: { speed: 65, power: 45, range: 90, cost: 55, safety: 35 } },
  ],
  shuffle: [
    { label: "Alpha", color: "var(--chart-1)", values: { speed: 35, power: 90, range: 45, cost: 80, safety: 50 } },
    { label: "Beta", color: "var(--chart-2)", values: { speed: 75, power: 40, range: 85, cost: 30, safety: 70 } },
    { label: "Gamma", color: "var(--chart-3)", values: { speed: 55, power: 70, range: 30, cost: 95, safety: 60 } },
  ],
}
type Key = keyof typeof datasets

export default function Demo() {
  const [key, setKey] = useState<Key>("base")
  const [hovered, setHovered] = useState<number | null>(null)
  const data = datasets[key]
  const items = data.map((d) => ({ label: d.label, value: 0, color: d.color }))
  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2">
        {(["base", "shuffle"] as const).map((id) => (
          <button
            className="rounded-md border border-border px-3 py-1 text-sm"
            key={id}
            onClick={() => setKey(id)}
            type="button"
          >
            {id === "base" ? "Base" : "Shuffle"}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-10">
        <RadarChart
          data={data}
          hoveredIndex={hovered}
          metrics={metrics}
          onHoverChange={setHovered}
          size={320}
        >
          <RadarGrid />
          <RadarAxis />
          <RadarLabels />
          {data.map((d, i) => (
            <RadarArea index={i} key={d.label} showGlow />
          ))}
        </RadarChart>
        <RadarChart
          animate={false}
          data={data}
          hoveredIndex={hovered}
          levels={3}
          margin={40}
          metrics={metrics}
          onHoverChange={setHovered}
          size={200}
        >
          <RadarGrid showLabels={false} />
          <RadarAxis />
          <RadarLabels fontSize={9} interactive offset={16} />
          {data.map((d, i) => (
            <RadarArea index={i} key={d.label} showPoints={false} showStroke={false} />
          ))}
        </RadarChart>
        <ChartLegend
          className="w-48"
          hoveredIndex={hovered}
          items={items}
          showValue={false}
          onHover={setHovered}
        />
      </div>
    </div>
  )
}
