"use client"
import { useState } from "react"

import { Bar, BarChart, BarChartLoading, BarXAxis, ChartTooltip, Grid } from "@/components/ui/charts"

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug"]
const data = months.map((name, i) => ({ name, value: Math.round(300 + Math.sin(i * 0.9) * 90 + i * 12) }))

export default function Demo() {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setLoaded((v) => !v)}
          type="button"
        >
          {loaded ? "Unload" : "Load"}
        </button>
      </div>
      {loaded ? (
        <BarChart data={data}>
          <Grid horizontal />
          <Bar dataKey="value" />
          <BarXAxis />
          <ChartTooltip />
        </BarChart>
      ) : (
        <BarChartLoading />
      )}
    </div>
  )
}
