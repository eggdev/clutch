"use client"
import { useEffect, useState } from "react"

import { ChartStatFlow } from "@/components/ui/charts"

const datasets = {
  base: { revenue: 128400, visitors: 48200, rating: 4.6 },
  shuffle: { revenue: 93150, visitors: 1250000, rating: 3.8 },
}
type Key = keyof typeof datasets

export default function Demo() {
  // NumberFlow is client-only: render after mount so the server HTML matches.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [key, setKey] = useState<Key>("base")
  if (!mounted) return null
  const v = datasets[key]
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
        <div className="flex w-40 flex-col items-center">
          <ChartStatFlow
            formatOptions={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
            label="Revenue"
            value={v.revenue}
          />
        </div>
        <div className="flex w-40 flex-col items-center">
          <ChartStatFlow
            formatOptions={{ notation: "compact", maximumFractionDigits: 1 }}
            label="Visitors"
            value={v.visitors}
            valueClassName="text-4xl font-bold"
          />
        </div>
        <div className="flex w-40 flex-col items-center">
          <ChartStatFlow
            formatOptions={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
            icon={<span className="text-lg">★</span>}
            label="Rating"
            suffix="/5"
            value={v.rating}
          />
        </div>
      </div>
    </div>
  )
}
