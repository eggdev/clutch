import { cn } from "@/lib/utils"
import { attrsOf } from "../chart-motion"
import type { AnyH } from "../chart-context"
import { PatternOrientation, type PatternOrientationType } from "./constants"
import { Pattern } from "./pattern"

export function pathForOrientation({
  height,
  orientation
}: {
  height: number
  orientation: PatternOrientationType
}): string {
  switch (orientation) {
    case PatternOrientation.horizontal:
      return `M 0,${height / 2} l ${height},0`
    case PatternOrientation.diagonal:
      return `M 0,${height} l ${height},${-height} M ${-height / 4},${height / 4} l ${height / 2},${-height / 2}
             M ${(3 / 4) * height},${(5 / 4) * height} l ${height / 2},${-height / 2}`
    case PatternOrientation.diagonalRightToLeft:
      return `M 0,0 l ${height},${height}
        M ${-height / 4},${(3 / 4) * height} l ${height / 2},${height / 2}
        M ${(3 / 4) * height},${-height / 4} l ${height / 2},${height / 2}`
    default:
      return `M ${height / 2}, 0 l 0, ${height}`
  }
}

export interface PatternLinesProps {
  id: string
  width: number
  height: number
  className?: string | undefined
  background?: string | undefined
  stroke?: string | undefined
  strokeWidth?: number | string | undefined
  strokeDasharray?: string | number | undefined
  strokeLinecap?: "square" | "butt" | "round" | "inherit" | undefined
  shapeRendering?: string | number | undefined
  orientation?: PatternOrientationType[] | undefined
}

export function Lines(h: AnyH, props: PatternLinesProps) {
  const {
    id,
    width,
    height,
    stroke,
    strokeWidth,
    strokeDasharray,
    strokeLinecap = "square",
    shapeRendering = "auto",
    orientation = ["vertical"],
    background,
    className
  } = props
  return Pattern(h, {
    id,
    width,
    height,
    children: [
      background
        ? h.rect.attrs({ class: "visx-pattern-line-background", fill: background, height: String(height), width: String(width) })
        : null,
      orientation.map((o, i) =>
        h.path
          .attrs(
            attrsOf({
              class: cn("visx-pattern-line", className),
              d: pathForOrientation({ orientation: o, height }),
              "shape-rendering": shapeRendering,
              stroke,
              "stroke-dasharray": strokeDasharray,
              "stroke-linecap": strokeLinecap,
              "stroke-width": strokeWidth
            })
          )
          .key(`visx-${id}-line-${o}-${i}`)
      )
    ]
  })
}
