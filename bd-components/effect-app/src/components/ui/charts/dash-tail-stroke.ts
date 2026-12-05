import type { AnyH } from "./chart-context"

export interface DashTailStrokeOptions {
  /** SVG path `d` for the full series (single curved path). */
  pathD: string | null
  /** Total length of `pathD` in user units. */
  pathLength: number
  /** Path length at which the dashed tail begins. */
  dashStartLength: number
  /** X coordinate (chart inner space) where the tail clip begins. */
  dashStartX: number
  innerWidth: number
  innerHeight: number
  /** Stroke paint: solid color or gradient url. */
  stroke: string
  strokeWidth: number
  dashArray: string
  /** Unique id for the tail clip path. */
  id: string
  /**
   * Paths whose `d` a mount owns (the data-change morph, `animatedSeriesPath`).
   * The head mount also writes its `stroke-dasharray` each frame.
   */
  morphPaths?: { head: unknown; tail: unknown } | undefined
}

/** `DashTailStroke`: solid head plus a dashed tail on the same curved path. */
export function DashTailStroke(h: AnyH, options: DashTailStrokeOptions) {
  const {
    pathD,
    pathLength,
    dashStartLength,
    dashStartX,
    innerWidth,
    innerHeight,
    stroke,
    strokeWidth,
    dashArray,
    id,
    morphPaths
  } = options
  const clipPathId = id.replace(/:/g, "")

  if (!pathD || pathLength <= 0 || dashStartLength >= pathLength) return null

  const pad = strokeWidth * 2
  const tailWidth = Math.max(0, innerWidth - dashStartX + pad)

  return [
    h.defs.children(
      h.clipPath.attr("id", clipPathId).children(
        h.rect.attrs({
          height: String(innerHeight + pad),
          width: String(tailWidth),
          x: String(dashStartX - strokeWidth),
          y: String(-strokeWidth)
        })
      )
    ),
    // Solid head: same curved path, gradient/fade preserved
    morphPaths
      ? (morphPaths.head as typeof h.path).attrs({
          fill: "none",
          stroke,
          "stroke-linecap": "round",
          "stroke-width": String(strokeWidth)
        })
      : h.path.attrs({
          d: pathD,
          fill: "none",
          stroke,
          "stroke-dasharray": `${dashStartLength} ${Math.max(1, pathLength - dashStartLength)}`,
          "stroke-linecap": "round",
          "stroke-width": String(strokeWidth)
        }),
    // Dashed tail: clipped to x >= dashStartX so dashes follow the curve
    morphPaths
      ? (morphPaths.tail as typeof h.path).attrs({
          "clip-path": `url(#${clipPathId})`,
          fill: "none",
          stroke,
          "stroke-dasharray": dashArray,
          "stroke-linecap": "round",
          "stroke-width": String(strokeWidth)
        })
      : h.path.attrs({
          "clip-path": `url(#${clipPathId})`,
          d: pathD,
          fill: "none",
          stroke,
          "stroke-dasharray": dashArray,
          "stroke-linecap": "round",
          "stroke-width": String(strokeWidth)
        })
  ]
}
