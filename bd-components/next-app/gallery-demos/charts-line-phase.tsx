"use client"
import { useState } from "react"

import { type ChartPhase, Grid, Line, LineChart, XAxis, YAxis } from "@/components/ui/charts"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  value: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}))

export default function Demo() {
  const [status, setStatus] = useState<"loading" | "ready">("ready")
  const [phase, setPhase] = useState<ChartPhase | "none">("none")
  const [cycles, setCycles] = useState(0)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setStatus(status === "ready" ? "loading" : "ready")}
          type="button"
        >
          {status === "ready" ? "Load" : "Finish"}
        </button>
        <span className="text-sm text-muted-foreground">{`phase ${phase}, pulse cycles ${cycles}`}</span>
      </div>
      <LineChart data={data} onPhaseChange={setPhase} status={status}>
        <Grid horizontal />
        <Line dataKey="value" onLoadingPulseCycleComplete={() => setCycles((n) => n + 1)} />
        <XAxis />
        <YAxis />
      </LineChart>
    </div>
  )
}
