import type { AnyH } from "./chart-context"
import { DashTailStroke } from "./dash-tail-stroke"
import { pathStrokeMetrics, resolveDashStartX, resolveDashTailBounds } from "./path-stroke-utils"

export interface SeriesDashTailOverlayOptions {
  dashFromIndex?: number | undefined
  dashArray: string
  data: Record<string, unknown>[]
  /** The base stroke's `d`; its length is measured here. */
  pathD: string | null
  innerWidth: number
  innerHeight: number
  stroke: string
  strokeWidth: number
  xScale: (value: Date | number) => number | undefined
  xAccessor: (datum: Record<string, unknown>) => Date | number
  /** Unique id for the tail clip path. */
  id: string
  /**
   * Builds the morphing head and tail paths (`animatedSeriesPath`) given the
   * solid-head fraction of the path length. Omit for static paths.
   */
  morphPaths?: ((dashFrac: number) => { head: unknown; tail: unknown }) | undefined
}

/** `SeriesDashTailOverlay`: dashed tail from `dashFromIndex` on a series stroke. */
export function SeriesDashTailOverlay(h: AnyH, options: SeriesDashTailOverlayOptions) {
  const { dashFromIndex, dashArray, data, pathD, innerWidth, innerHeight, stroke, strokeWidth, xScale, xAccessor, id, morphPaths } =
    options
  const hasDashTail = resolveDashTailBounds(dashFromIndex, data.length)
  if (!hasDashTail || dashFromIndex == null) return null
  const { pathLength } = pathStrokeMetrics(pathD)
  if (pathLength <= 0) return null

  const dashStartX = resolveDashStartX(data, dashFromIndex, xScale, xAccessor)
  // Linear (index-based) approximation of the path length at `dashFromIndex`
  // (the original's choice: exact for evenly spaced data at flat regions).
  const dashStartLength = (dashFromIndex / Math.max(1, data.length - 1)) * pathLength

  return DashTailStroke(h, {
    dashArray,
    dashStartLength,
    dashStartX,
    innerHeight,
    innerWidth,
    pathD,
    pathLength,
    stroke,
    strokeWidth,
    id,
    morphPaths: morphPaths?.(dashFromIndex / Math.max(1, data.length - 1))
  })
}
