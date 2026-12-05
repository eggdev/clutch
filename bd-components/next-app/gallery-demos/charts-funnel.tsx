"use client"
import { useEffect, useState } from "react"

import { FunnelChart, PatternLines } from "@/components/ui/charts"

const datasets = {
  base: [
    { label: "Visits", value: 12000 },
    { label: "Signups", value: 7400 },
    { label: "Trials", value: 4100 },
    { label: "Paid", value: 1900 },
    { label: "Renewed", value: 1100 },
  ],
  shuffle: [
    { label: "Visits", value: 9000 },
    { label: "Signups", value: 3200 },
    { label: "Trials", value: 2600 },
    { label: "Paid", value: 800 },
    { label: "Renewed", value: 300 },
  ],
}
type Key = keyof typeof datasets

const gradientStages = [
  {
    label: "Leads",
    value: 800,
    gradient: [
      { offset: "0%", color: "#8B5CF6" },
      { offset: "100%", color: "#3B82F6" },
    ],
  },
  { label: "Calls", value: 520, color: "var(--chart-2)" },
  { label: "Offers", value: 300, color: "var(--chart-3)" },
  { label: "Won", value: 140, displayValue: "140 deals" },
]

export default function Demo() {
  // Motion's initial styles are client-only: render after mount so the server HTML matches.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [key, setKey] = useState<Key>("base")
  const [hovered, setHovered] = useState<number | null>(null)
  if (!mounted) return null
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
      <div className="flex items-start gap-10">
        <div className="flex w-[520px] flex-col gap-8">
          <FunnelChart
            data={datasets[key]}
            hoveredIndex={hovered}
            onHoverChange={setHovered}
          />
          <FunnelChart
            data={gradientStages}
            edges="straight"
            grid
            labelAlign="start"
            labelLayout="grouped"
            renderPattern={(id, color) => (
              <PatternLines
                height={6}
                id={id}
                orientation={["diagonal"]}
                stroke={color}
                strokeWidth={1}
                width={6}
              />
            )}
          />
        </div>
        <div className="w-[200px]">
          <FunnelChart
            data={datasets[key]}
            edges="straight"
            gap={8}
            labelLayout="grouped"
            orientation="vertical"
            showPercentage={false}
          />
        </div>
      </div>
    </div>
  )
}
