"use client"
import { useEffect, useState } from "react"

import { ChartLegend, Ring, RingCenter, RingChart } from "@/components/ui/charts"

const datasets = {
  base: [
    { label: "Move", value: 420, maxValue: 600 },
    { label: "Exercise", value: 24, maxValue: 30 },
    { label: "Stand", value: 9, maxValue: 12 },
  ],
  shuffle: [
    { label: "Move", value: 180, maxValue: 600 },
    { label: "Exercise", value: 12, maxValue: 30 },
    { label: "Stand", value: 11, maxValue: 12 },
  ],
}
type Key = keyof typeof datasets

const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"]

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
        <RingChart
          baseInnerRadius={60}
          data={data}
          hoveredIndex={hovered}
          onHoverChange={setHovered}
          size={260}
        >
          {data.map((d, i) => (
            <Ring index={i} key={d.label} />
          ))}
          <RingCenter defaultLabel="Total" />
        </RingChart>
        <RingChart
          baseInnerRadius={30}
          data={data}
          hoveredIndex={hovered}
          onHoverChange={setHovered}
          ringGap={4}
          size={160}
          strokeWidth={10}
        >
          {data.map((d, i) => (
            <Ring index={i} key={d.label} lineCap="butt" showGlow={false} />
          ))}
        </RingChart>
        <RingChart
          baseInnerRadius={24}
          data={data}
          hoveredIndex={hovered}
          onHoverChange={setHovered}
          ringGap={4}
          size={120}
          strokeWidth={8}
        >
          {data.map((d, i) => (
            <Ring animate={false} index={i} key={d.label} />
          ))}
        </RingChart>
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
