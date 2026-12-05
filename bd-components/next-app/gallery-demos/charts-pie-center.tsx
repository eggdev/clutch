"use client"
import { useEffect, useState } from "react"

import { PieCenter, PieCenterShell, PieChart, PieSlice } from "@/components/ui/charts"

const datasets = {
  base: [
    { label: "Rent", value: 620 },
    { label: "Fees", value: 240 },
    { label: "Parking", value: 140 },
    { label: "Other", value: 80 },
  ],
  shuffle: [
    { label: "Rent", value: 380 },
    { label: "Fees", value: 410 },
    { label: "Parking", value: 90 },
    { label: "Other", value: 200 },
  ],
}
type Key = keyof typeof datasets

export default function Demo() {
  // NumberFlow is client-only: render after mount so the server HTML matches.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [key, setKey] = useState<Key>("base")
  const [hovered, setHovered] = useState<number | null>(null)
  const data = datasets[key]
  if (!mounted) return null
  const total = data.reduce((sum, d) => sum + d.value, 0)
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
          size={240}
        >
          {data.map((d, i) => (
            <PieSlice index={i} key={d.label} />
          ))}
          <PieCenter>
            {({ value, label, isHovered }) => (
              <div className="flex flex-col items-center gap-1">
                <span className="text-muted-foreground text-xs">{label}</span>
                <span className={isHovered ? "font-bold text-xl" : "text-xl"}>
                  {`$${value}`}
                </span>
              </div>
            )}
          </PieCenter>
        </PieChart>
        <div className="flex h-[200px] w-[200px] items-center justify-center rounded-md border border-border">
          <PieCenterShell
            centerValue={total}
            contextSize={200}
            defaultLabel="Revenue"
            innerRadiusPx={70}
            prefix="$"
          />
        </div>
        <div className="flex h-[200px] w-[200px] items-center justify-center rounded-md border border-border">
          <PieCenterShell
            animateEntrance={false}
            centerValue={total}
            contextSize={200}
            defaultLabel="Collected"
            innerRadiusPx={70}
            suffix=" USD"
          />
        </div>
      </div>
    </div>
  )
}
