"use client"
import { useState } from "react"

import {
  AreaSparkline,
  BarSparkline,
  LineSparkline,
  useSparklineHover,
} from "@/components/ui/charts"

interface Row {
  day: number
  value: number
}

const make = (phase: number, base: number): Row[] =>
  Array.from({ length: 24 }, (_, i) => ({
    day: i + 1,
    value: Math.round(base + Math.sin(i * 0.7 + phase) * 30 + Math.cos(i * 0.3) * 12 + i * 2),
  }))

const datasets = { base: make(0, 100), shuffle: make(2, 120) }

export default function Demo() {
  const [key, setKey] = useState<"base" | "shuffle">("base")
  const data = datasets[key]
  const hover = useSparklineHover<Row>()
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
      <div className="text-sm">
        {hover.index === null
          ? "Hover a sparkline"
          : `Day ${hover.index + 1}: ${hover.datum?.value ?? null}`}
      </div>
      <div className="flex items-center gap-8">
        <div className="w-48">
          <LineSparkline data={data} dataKey="value" height={48} {...hover.sparklineProps} />
        </div>
        <div className="w-48">
          <AreaSparkline data={data} dataKey="value" height={48} {...hover.sparklineProps} />
        </div>
        <div className="w-48">
          <BarSparkline data={data} dataKey="value" height={48} {...hover.sparklineProps} />
        </div>
      </div>
      <div className="flex items-center gap-8">
        <div className="w-48">
          <LineSparkline crosshair="gradient" curve="linear" data={data} dataKey="value" endDot height={48} />
        </div>
        <div className="w-48">
          <AreaSparkline data={data} dataKey="value" fill="solid" fillOpacity={0.15} height={48} hoverTransition={false} />
        </div>
        <div className="w-48">
          <LineSparkline data={data} dataKey="value" edgeFade height={48} />
        </div>
      </div>
    </div>
  )
}
