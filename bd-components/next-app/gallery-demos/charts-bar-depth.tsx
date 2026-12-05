"use client"
import { useState } from "react"

import {
  Bar,
  BarChart,
  BarDepthBack,
  BarDepthFront,
  BarDepthProvider,
  BarPulse,
  BarXAxis,
  ChartTooltip,
  Grid,
} from "@/components/ui/charts"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]
const single = [180, 240, 0, 320, 410, -90, 280, 360].map((value, i) => ({ name: months[i]!, value }))
const stacked = [180, 240, 0, 320, 410, 150, 280, 360].map((total, i) => ({
  name: months[i]!,
  a: Math.round(total * 0.6),
  b: total - Math.round(total * 0.6),
  total,
}))

const buttons: Array<[string, string]> = [
  ["single", "Single"],
  ["stacked", "Stacked"],
  ["replay", "Replay"],
]

const segments = (d: Record<string, unknown>) => [
  { value: d.a as number, color: "var(--chart-line-primary, var(--chart-1))" },
  { value: d.b as number, color: "var(--chart-2)" },
]

export default function Demo() {
  const [key, setKey] = useState("single")
  const [replay, setReplay] = useState(0)
  return (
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
      {key === "stacked" ? (
        <BarDepthProvider minBarHeight={6} segmentsAccessor={segments}>
          <BarChart data={stacked} revealSignature={String(replay)} stacked>
            <Grid horizontal />
            <BarDepthBack dataKey="total" />
            <Bar dataKey="a" fill="var(--chart-line-primary, var(--chart-1))" minBarHeight={6} perspective />
            <Bar dataKey="b" fill="var(--chart-2)" minBarHeight={6} perspective />
            <BarDepthFront dataKey="total" />
            <BarXAxis />
            <ChartTooltip />
          </BarChart>
        </BarDepthProvider>
      ) : (
        <BarDepthProvider minBarHeight={6}>
          <BarChart data={single} revealSignature={String(replay)}>
            <Grid horizontal />
            <BarDepthBack dataKey="value" />
            <Bar dataKey="value" minBarHeight={6} perspective />
            <BarDepthFront dataKey="value" />
            <BarPulse activeIndex={4} dataKey="value" pulsePaused />
            <BarXAxis />
            <ChartTooltip />
          </BarChart>
        </BarDepthProvider>
      )}
    </div>
  )
}
