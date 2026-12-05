import { bisector } from "d3-array"
import type { BandConfig, ChartSelection, LineConfig, TooltipData } from "./chart-context"
import type { ScaleLinear, ScaleTime } from "./visx-scale"
import { normalizeYAxisId } from "./y-axis-scales"

export type { ChartSelection }

/**
 * Pure parts of the React `useChartInteraction` hook: pixel -> tooltip
 * resolution. The pointer handlers and the scheduling live in the chart shell
 * (`time-series-chart-shell.ts`), which turns pointer events into messages.
 */

/** Pixel y per line dataKey, plus band edge keys (line keys win on collisions). */
export function resolveYPositions(
  d: Record<string, unknown>,
  lines: LineConfig[],
  bands: BandConfig[] | undefined,
  yScales: Record<string, ScaleLinear<number>>,
  yScale: ScaleLinear<number>
): Record<string, number> {
  const yPositions: Record<string, number> = {}
  const place = (key: string, yAxisId: string | number | undefined) => {
    const value = d[key]
    if (typeof value === "number") {
      const axisScale = yScales[normalizeYAxisId(yAxisId)] ?? yScale
      yPositions[key] = axisScale(value) ?? 0
    }
  }
  for (const band of bands ?? []) {
    if (band.showInTooltip) {
      place(band.upperKey, band.yAxisId)
      place(band.lowerKey, band.yAxisId)
    }
  }
  // Lines last so they win when a band edge shares a line's key.
  for (const line of lines) {
    place(line.dataKey, line.yAxisId)
  }
  return yPositions
}

export interface InteractionInputs {
  xScale: ScaleTime<number>
  yScale: ScaleLinear<number>
  yScales: Record<string, ScaleLinear<number>>
  data: Record<string, unknown>[]
  lines: LineConfig[]
  bands?: BandConfig[] | undefined
  xAccessor: (d: Record<string, unknown>) => Date
}

const bisectFor = (xAccessor: (d: Record<string, unknown>) => Date) =>
  bisector<Record<string, unknown>, Date>((d) => xAccessor(d)).left

/** Index of the data point nearest to a chart-local pixel x. */
export function resolveIndexFromX(inputs: InteractionInputs, pixelX: number): number {
  const { xScale, data, xAccessor } = inputs
  const x0 = xScale.invert(pixelX)
  const index = bisectFor(xAccessor)(data, x0, 1)
  const d0 = data[index - 1]
  const d1 = data[index]
  if (!d0) return 0
  if (d1) {
    const d0Time = xAccessor(d0).getTime()
    const d1Time = xAccessor(d1).getTime()
    if (x0.getTime() - d0Time > d1Time - x0.getTime()) return index
  }
  return index - 1
}

/** Tooltip for a chart-local pixel x, or null when there is no data. */
export function resolveTooltipFromX(inputs: InteractionInputs, pixelX: number): TooltipData | null {
  const { xScale, yScale, yScales, data, lines, bands, xAccessor } = inputs
  const x0 = xScale.invert(pixelX)
  const index = bisectFor(xAccessor)(data, x0, 1)
  const d0 = data[index - 1]
  const d1 = data[index]
  if (!d0) return null

  let d = d0
  let finalIndex = index - 1
  if (d1) {
    const d0Time = xAccessor(d0).getTime()
    const d1Time = xAccessor(d1).getTime()
    if (x0.getTime() - d0Time > d1Time - x0.getTime()) {
      d = d1
      finalIndex = index
    }
  }
  return {
    point: d,
    index: finalIndex,
    x: xScale(xAccessor(d)) ?? 0,
    yPositions: resolveYPositions(d, lines, bands, yScales, yScale)
  }
}

/** Drag / two-finger selection between two chart-local pixel x values. */
export function resolveSelection(inputs: InteractionInputs, a: number, b: number): ChartSelection {
  const startX = Math.min(a, b)
  const endX = Math.max(a, b)
  return {
    startX,
    endX,
    startIndex: resolveIndexFromX(inputs, startX),
    endIndex: resolveIndexFromX(inputs, endX),
    active: true
  }
}
