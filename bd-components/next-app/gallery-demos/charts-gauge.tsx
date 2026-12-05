"use client"
import { useEffect, useState } from "react"

import { Gauge } from "@/components/ui/charts"

const values = { base: 72, low: 28, high: 91 }
type Key = keyof typeof values
const labels: Record<Key, string> = { base: "Base", low: "Low", high: "High" }

export default function Demo() {
  // NumberFlow and motion's initial styles are client-only: render after mount so the server HTML matches.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [key, setKey] = useState<Key>("base")
  const value = values[key]
  if (!mounted) return null
  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2">
        {(Object.keys(values) as Key[]).map((id) => (
          <button
            className="rounded-md border border-border px-3 py-1 text-sm"
            key={id}
            onClick={() => setKey(id)}
            type="button"
          >
            {labels[id]}
          </button>
        ))}
      </div>
      <div className="flex items-start gap-10">
        <div className="w-80">
          <Gauge centerValue={value} defaultLabel="Score" suffix="%" value={value} />
        </div>
        <Gauge
          centerValue={value}
          defaultLabel="Load"
          endAngle={360}
          height={190}
          notchCornerRadius={2}
          startAngle={180}
          totalNotches={30}
          uniformWidth
          useGradient
          value={value}
          width={260}
        />
      </div>
      <div className="flex w-[420px] flex-col gap-6">
        <Gauge
          centerValue={value}
          defaultLabel="Progress"
          labelAlign="start"
          labelPlacement="top"
          orientation="linear"
          suffix="%"
          value={value}
        />
        <Gauge
          centerValue={value}
          defaultLabel="Capacity"
          labelAlign="end"
          labelPlacement="right"
          notchCornerRadius={2}
          orientation="linear"
          totalNotches={24}
          uniformWidth={false}
          useGradient
          value={value}
          width={420}
        />
      </div>
    </div>
  )
}
