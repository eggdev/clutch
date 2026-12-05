"use client"
import "./fixed-random"
import { useState } from "react"

import {
  HEATMAP_DEFAULT_ENTER_EASE,
  HeatmapCells,
  HeatmapChart,
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis,
} from "@/components/ui/charts/heatmap"
import { heatmapColumns } from "./heatmap-data"

// A short reveal, so each step has settled by its screenshot.
const enterTransition = { type: "tween" as const, duration: 0.4, ease: HEATMAP_DEFAULT_ENTER_EASE }

const data = heatmapColumns(52, 0)

const buttons: Array<["ready" | "loading", string]> = [
  ["ready", "Ready"],
  ["loading", "Loading"],
]

export default function Demo() {
  const [status, setStatus] = useState<"ready" | "loading">("loading")
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        {buttons.map(([id, label]) => (
          <button
            className="rounded-md border border-border px-3 py-1 text-sm"
            key={id}
            onClick={() => setStatus(id)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      <HeatmapChart
        animationDuration={900}
        data={data}
        enterTransition={enterTransition}
        loadingLabel="Loading"
        status={status}
      >
        <HeatmapCells />
        <HeatmapXAxis />
        <HeatmapYAxis />
        <HeatmapTooltip />
      </HeatmapChart>
    </div>
  )
}
