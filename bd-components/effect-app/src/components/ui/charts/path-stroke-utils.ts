/** Whether `dashFromIndex` marks a dashed tail inside the data. */
export function resolveDashTailBounds(dashFromIndex: number | undefined, dataLength: number): boolean {
  return dashFromIndex != null && dashFromIndex >= 0 && dashFromIndex < dataLength - 1
}

export function resolveDashStartX(
  data: Record<string, unknown>[],
  dashFromIndex: number,
  xScale: (value: Date | number) => number | undefined,
  xAccessor: (datum: Record<string, unknown>) => Date | number
): number {
  const dashFromPoint = data[dashFromIndex]
  if (!dashFromPoint) return 0
  return xScale(xAccessor(dashFromPoint)) ?? 0
}

export function findPathLengthAtX(path: SVGPathElement | null, pathLength: number, targetX: number): number {
  if (!path || pathLength === 0) return 0
  let low = 0
  let high = pathLength
  const tolerance = 0.5
  while (high - low > tolerance) {
    const mid = (low + high) / 2
    const point = path.getPointAtLength(mid)
    if (point.x < targetX) low = mid
    else high = mid
  }
  return (low + high) / 2
}

export interface PathStrokeMetrics {
  pathD: string | null
  pathLength: number
}

const EMPTY_METRICS: PathStrokeMetrics = { pathD: null, pathLength: 0 }

let measurer: SVGPathElement | null = null
const lengths = new Map<string, number>()
const MAX_CACHED = 32

/**
 * `usePathStrokeMetrics`, as a pure function of the path `d`: the React hook
 * reads `getTotalLength()` off the rendered path in an effect and re-renders.
 * Here the view needs the length in the same render, so a detached path
 * measures it. Measurements are cached by `d`, so hover renders do no work.
 */
export function pathStrokeMetrics(d: string | null | undefined): PathStrokeMetrics {
  if (!d) return EMPTY_METRICS
  let length = lengths.get(d)
  if (length === undefined) {
    measurer ??= document.createElementNS("http://www.w3.org/2000/svg", "path")
    measurer.setAttribute("d", d)
    length = measurer.getTotalLength()
    if (lengths.size >= MAX_CACHED) lengths.delete(lengths.keys().next().value as string)
    lengths.set(d, length)
  }
  return { pathD: d, pathLength: length }
}
