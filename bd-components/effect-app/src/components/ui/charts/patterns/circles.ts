import { cn } from "@/lib/utils"
import { attrsOf } from "../chart-motion"
import type { AnyH } from "../chart-context"
import { Pattern } from "./pattern"

export interface PatternCirclesProps {
  id: string
  width: number
  height: number
  radius?: number | undefined
  fill?: string | undefined
  className?: string | undefined
  stroke?: string | undefined
  strokeWidth?: number | string | undefined
  strokeDasharray?: number | string | undefined
  /** Fill in circles within the pattern gaps to increase pattern density. */
  complement?: boolean | undefined
  background?: string | undefined
}

export function Circles(h: AnyH, props: PatternCirclesProps) {
  const { id, width, height, radius = 2, fill, stroke, strokeWidth, strokeDasharray, background, complement = false, className } = props
  const corners: [number, number][] = complement
    ? [
        [0, 0],
        [0, height],
        [width, 0],
        [width, height]
      ]
    : []
  const circle = (cx: number, cy: number, cls: string) =>
    h.circle.attrs(
      attrsOf({
        class: cls,
        cx,
        cy,
        fill,
        r: radius,
        stroke,
        "stroke-dasharray": strokeDasharray,
        "stroke-width": strokeWidth
      })
    )
  return Pattern(h, {
    id,
    width,
    height,
    children: [
      background ? h.rect.attrs({ fill: background, height: String(height), width: String(width) }) : null,
      circle(width / 2, height / 2, cn("visx-pattern-circle", className)),
      corners.map(([cx, cy]) =>
        circle(cx, cy, cn("visx-pattern-circle visx-pattern-circle-complement", className)).key(`${id}-complement-${cx}-${cy}`)
      )
    ]
  })
}
