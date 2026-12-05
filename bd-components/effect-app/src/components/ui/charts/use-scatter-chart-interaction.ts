import type { TooltipData } from "./chart-context"
import { type ScatterJitterOffsets, scatterJitterOffset } from "./scatter-jitter"
import { type InteractionInputs, resolveIndexFromX, resolveSelection, resolveTooltipFromX } from "./use-chart-interaction"
import { normalizeYAxisId } from "./y-axis-scales"

/**
 * Pure parts of the React `useScatterChartInteraction` hook: pixel -> tooltip
 * resolution, with the nearest-point hit test when jitter is on. The pointer
 * handlers and the scheduling live in `scatter-chart-shell.ts`.
 */

export interface ScatterInteractionInputs extends InteractionInputs {
  /** When set, hover resolves to the nearest jittered point (2D hit test). */
  jitter: ScatterJitterOffsets | null
}

interface JitteredPoint {
  index: number
  dataKey: string
  x: number
  y: number
}

/** Jittered pixel positions for every rendered point (only when jitter is on). */
function jitteredPoints(inputs: ScatterInteractionInputs & { jitter: ScatterJitterOffsets }): JitteredPoint[] {
  const { jitter, lines, data, xScale, xAccessor, yScale, yScales } = inputs
  const points: JitteredPoint[] = []
  for (const [seriesIndex, line] of lines.entries()) {
    const axisScale = yScales[normalizeYAxisId(line.yAxisId)] ?? yScale
    for (const [index, d] of data.entries()) {
      const value = d[line.dataKey]
      if (typeof value !== "number") continue
      const offset = scatterJitterOffset(jitter, index, seriesIndex)
      points.push({
        index,
        dataKey: line.dataKey,
        x: (xScale(xAccessor(d)) ?? 0) + offset.x,
        y: (axisScale(value) ?? 0) + offset.y
      })
    }
  }
  return points
}

/** Tooltip for a chart-local pixel: the nearest column, or with jitter the nearest point. */
export function resolveScatterTooltip(
  inputs: ScatterInteractionInputs,
  pixelX: number,
  pixelY: number
): TooltipData | null {
  const { jitter } = inputs
  if (!jitter) return resolveTooltipFromX(inputs, pixelX)
  const points = jitteredPoints({ ...inputs, jitter })
  if (points.length === 0) return resolveTooltipFromX(inputs, pixelX)
  let nearest: JitteredPoint | null = null
  let nearestDistance = Number.POSITIVE_INFINITY
  for (const point of points) {
    const dx = point.x - pixelX
    const dy = point.y - pixelY
    const distance = dx * dx + dy * dy
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearest = point
    }
  }
  if (!nearest) return null
  const { data, lines, xScale, xAccessor, yScale, yScales } = inputs
  const d = data[nearest.index]
  if (!d) return null
  const xPositions: Record<string, number> = {}
  const yPositions: Record<string, number> = {}
  const baseX = xScale(xAccessor(d)) ?? 0
  for (const [seriesIndex, line] of lines.entries()) {
    const value = d[line.dataKey]
    if (typeof value !== "number") continue
    const axisScale = yScales[normalizeYAxisId(line.yAxisId)] ?? yScale
    const offset = scatterJitterOffset(jitter, nearest.index, seriesIndex)
    xPositions[line.dataKey] = baseX + offset.x
    yPositions[line.dataKey] = (axisScale(value) ?? 0) + offset.y
  }
  return { point: d, index: nearest.index, x: baseX, xPositions, yPositions, activeDataKey: nearest.dataKey }
}

export { resolveIndexFromX, resolveSelection }
