"use client"
import { useEffect, useState } from "react"

import { ChartLegend, PieCenter, PieChart, PieSlice } from "@/components/ui/charts"

const datasets = {
  base: [
    { label: "Chrome", value: 420 },
    { label: "Safari", value: 260 },
    { label: "Firefox", value: 180 },
    { label: "Edge", value: 120 },
    { label: "Other", value: 60 },
  ],
  shuffle: [
    { label: "Chrome", value: 250 },
    { label: "Safari", value: 340 },
    { label: "Firefox", value: 90 },
    { label: "Edge", value: 210 },
    { label: "Other", value: 140 },
  ],
}
type Key = keyof typeof datasets

const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]

export default function Demo() {
  // NumberFlow is client-only: render after mount so the server HTML matches.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [key, setKey] = useState<Key>("base")
  const [hovered, setHovered] = useState<number | null>(null)
  const data = datasets[key]
  if (!mounted) return null
  const items = data.map((d, i) => ({ label: d.label, value: d.value, color: colors[i] as string }))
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
        <PieChart
          cornerRadius={4}
          data={data}
          hoveredIndex={hovered}
          innerRadius={70}
          onHoverChange={setHovered}
          padAngle={0.02}
          size={280}
        >
          {data.map((d, i) => (
            <PieSlice index={i} key={d.label} showGlow />
          ))}
          <PieCenter prefix="#" />
        </PieChart>
        <div className="w-[220px]">
          <PieChart data={data} hoveredIndex={hovered} onHoverChange={setHovered}>
            {data.map((d, i) => (
              <PieSlice hoverEffect="grow" index={i} key={d.label} />
            ))}
          </PieChart>
        </div>
        <ChartLegend
          className="w-48"
          hoveredIndex={hovered}
          items={items}
          onHover={setHovered}
        />
      </div>
    </div>
  )
}
