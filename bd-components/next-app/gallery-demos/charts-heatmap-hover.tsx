"use client"
import { useState } from "react"

import {
  HEATMAP_DEFAULT_ENTER_EASE,
  HeatmapCells,
  HeatmapChart,
  HeatmapInteractionBoundary,
  HeatmapInteractionProvider,
  HeatmapLegend,
  HeatmapSeparator,
  HeatmapTooltip,
  HeatmapXAxis,
  HeatmapYAxis,
} from "@/components/ui/charts/heatmap"
import { heatmapColumns } from "./heatmap-data"

// A short reveal, so the page has settled when the first screenshot is taken.
const enterTransition = { type: "tween" as const, duration: 0.4, ease: HEATMAP_DEFAULT_ENTER_EASE }

const data = heatmapColumns(52, 0)

export default function Demo() {
  const [quarters, setQuarters] = useState(false)
  return (
    <HeatmapInteractionProvider>
      <HeatmapInteractionBoundary>
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <button
              className="rounded-md border border-border px-3 py-1 text-sm"
              onClick={() => setQuarters(!quarters)}
              type="button"
            >
              Toggle quarters
            </button>
          </div>
          <HeatmapChart animationDuration={900} data={data} enterTransition={enterTransition}>
            <HeatmapCells activeScale={1.6} inactiveOpacity={0.35} inactiveScale={0.8} />
            {quarters ? (
              <HeatmapSeparator groupBy="quarter" labelOffset={2} showLabels spacing={10} />
            ) : (
              <HeatmapSeparator every={4} spacing={6} strokeStyle="dashed" />
            )}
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
