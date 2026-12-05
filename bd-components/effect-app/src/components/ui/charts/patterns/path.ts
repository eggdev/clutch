import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import { attrsOf } from "../chart-motion"
import { Pattern } from "./pattern"

export interface PatternPathProps {
  /** Unique id for the pattern. */
  id: string
  /** Width of the pattern element. */
  width: number
  /** Height of the pattern element. */
  height: number
  /** d attribute of the path element */
  path?: string | undefined
  /** fill color applied to path. */
  fill?: string | undefined
  /** className applied to the path element. */
  className?: string | undefined
  /** Background color applied behind path. */
  background?: string | undefined
  /** Stroke color applied to path. */
  stroke?: string | undefined
  /** strokeWidth applied to path. */
  strokeWidth?: number | string | undefined
  /** strokeDasharray applied to path. */
  strokeDasharray?: string | number | undefined
  /** strokeLinecap applied to path. */
  strokeLinecap?: "square" | "butt" | "round" | "inherit" | undefined
  /** shapeRendering applied to path. */
  shapeRendering?: string | number | undefined
}

export function Path(h: AnyH, props: PatternPathProps) {
  const {
    id,
    width,
    height,
    path,
    fill = "transparent",
    stroke,
    strokeWidth,
    strokeDasharray,
    strokeLinecap = "square",
    shapeRendering = "auto",
    background,
    className
  } = props
  return Pattern(h, {
    id,
    width,
    height,
    children: [
      background ? h.rect.attrs({ fill: background, height: String(height), width: String(width) }) : null,
      h.path.attrs(
        attrsOf({
          class: cn("visx-pattern-path", className),
          d: path,
          fill,
          "shape-rendering": shapeRendering,
          stroke,
          "stroke-dasharray": strokeDasharray,
          "stroke-linecap": strokeLinecap,
          "stroke-width": strokeWidth
        })
      )
    ]
  })
}
