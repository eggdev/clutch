"use client"
import { useState } from "react"

import {
  HEATMAP_DEFAULT_ENTER_EASE,
  HeatmapCells,
  HeatmapChart,
  HeatmapInteractionBoundary,
  HeatmapInteractionProvider,
  HeatmapLegend,
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis,
} from "@/components/ui/charts/heatmap"
import { heatmapColumns } from "./heatmap-data"

// A short reveal, so the page has settled when the first screenshot is taken.
const enterTransition = { type: "tween" as const, duration: 0.4, ease: HEATMAP_DEFAULT_ENTER_EASE }

const datasets = [heatmapColumns(52, 0), heatmapColumns(52, 1)]

export default function Demo() {
  const [seed, setSeed] = useState(0)
  return (
    <HeatmapInteractionProvider>
      <HeatmapInteractionBoundary>
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <button
              className="rounded-md border border-border px-3 py-1 text-sm"
              onClick={() => setSeed(1 - seed)}
              type="button"
            >
              Next data
            </button>
          </div>
          <HeatmapChart
            animationDuration={900}
            data={datasets[seed]!}
            enterTransition={enterTransition}
          >
            <HeatmapCells />
            <HeatmapXAxis />
            <HeatmapYAxis />
            <HeatmapTooltip />
          </HeatmapChart>
          <HeatmapLegend />
        </div>
      </HeatmapInteractionBoundary>
    </HeatmapInteractionProvider>
  )
}
