import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import { Path } from "./path"

export interface PatternHexagonsProps {
  /** Unique id for the pattern. */
  id: string
  /** Height of the pattern element. */
  height: number
  /** Size of the hexagon shape. */
  size?: number | undefined
  /** Fill applied to hexagons. */
  fill?: string | undefined
  /** className applied to hexagon path element. */
  className?: string | undefined
  /** Background color applied behind hexagons. */
  background?: string | undefined
  /** Stroke color applied to hexagon paths. */
  stroke?: string | undefined
  /** strokeWidth applied to hexagon paths. */
  strokeWidth?: number | string | undefined
  /** strokeDasharray applied to hexagon paths. */
  strokeDasharray?: string | number | undefined
  /** strokeLinecap applied to hexagon paths. */
  strokeLinecap?: "square" | "butt" | "round" | "inherit" | undefined
  /** shapeRendering applied to hexagon paths. */
  shapeRendering?: string | number | undefined
}

export function Hexagons(h: AnyH, props: PatternHexagonsProps) {
  const { id, height, fill, stroke, strokeWidth, strokeDasharray, strokeLinecap, shapeRendering, background, className, size = 3 } =
    props
  const sqrtSize = Math.sqrt(size)
  return Path(h, {
    background,
    className: cn("visx-pattern-hexagon", className),
    fill,
    height: sqrtSize,
    id,
    path: `M ${height},0 l ${height},0 l ${height / 2},${(height * sqrtSize) / 2} l ${-height / 2},${(height * sqrtSize) / 2} l ${-height},0 l ${-height / 2},${(-height * sqrtSize) / 2} Z M 0,${(height * sqrtSize) / 2} l ${height / 2},0 M ${3 * height},${(height * sqrtSize) / 2} l ${-height / 2},0`,
    shapeRendering,
    stroke,
    strokeDasharray,
    strokeLinecap,
    strokeWidth,
    width: size
  })
}
