/**
 * The slice of `@visx/shape`, `@visx/grid`, `@visx/group` and `@visx/curve`
 * the charts use, producing the same SVG (class names, attribute defaults,
 * path data) from d3-shape and d3-scale.
 */
import { area as d3Area, line as d3Line } from "d3-shape"
import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import { attrsOf } from "./chart-motion"

export {
  curveBasis,
  curveBumpX,
  curveBumpY,
  curveCardinal,
  curveCatmullRom,
  curveLinear,
  curveMonotoneX,
  curveMonotoneY,
  curveNatural,
  curveStep,
  curveStepAfter,
  curveStepBefore
} from "d3-shape"

export type CurveFactory = Parameters<ReturnType<typeof d3Line>["curve"]>[0]

type Attrs = Record<string, string | number | boolean | undefined | null>

/** visx `<Group top left>`: `<g class="visx-group" transform="translate(left, top)">`. */
export const visxGroup = (
  h: AnyH,
  options: { top?: number; left?: number; transform?: string; className?: string | undefined; attrs?: Attrs } = {}
) =>
  h.g
    .attrs(
      attrsOf({
        class: cn("visx-group", options.className),
        transform: options.transform || `translate(${options.left ?? 0}, ${options.top ?? 0})`,
        ...(options.attrs ?? {})
      })
    )

/** visx `<Line from to>`. */
export const visxLine = (
  h: AnyH,
  options: {
    from: { x: number; y: number }
    to: { x: number; y: number }
    fill?: string
    className?: string | undefined
    attrs?: Attrs
  }
) => {
  const { from, to } = options
  const isRectilinear = from.x === to.x || from.y === to.y
  return h.line.attrs(
    attrsOf({
      class: cn("visx-line", options.className),
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
      fill: options.fill ?? "transparent",
      "shape-rendering": isRectilinear ? "crispEdges" : "auto",
      ...(options.attrs ?? {})
    })
  )
}

const bandwidthOf = (scale: any): number => ("bandwidth" in scale ? scale.bandwidth() : 0)
const coerceNumber = (value: unknown): number | undefined => {
  if ((typeof value === "function" || (typeof value === "object" && !!value)) && "valueOf" in (value as object)) {
    const num = (value as { valueOf(): unknown }).valueOf()
    if (typeof num === "number") return num
  }
  return value as number | undefined
}

const ticksOf = (scale: any, numTicks: number): Array<any> => (scale.ticks ? [...scale.ticks(numTicks)] : [])

export interface GridLineOptions {
  scale: any
  stroke?: string
  strokeWidth?: number
  strokeDasharray?: string | undefined
  numTicks?: number | undefined
  tickValues?: ReadonlyArray<any> | undefined
  className?: string | undefined
  /** Extra attributes on each line (`stroke-opacity`, ...). */
  attrs?: Attrs
}

/** visx `<GridRows scale width>`. */
export const visxGridRows = (h: AnyH, options: GridLineOptions & { width: number }) => {
  const { scale, width, stroke = "#eaf0f6", strokeWidth = 1, strokeDasharray, numTicks = 10, tickValues } = options
  const ticks = tickValues ?? ticksOf(scale, numTicks)
  const offset = bandwidthOf(scale) / 2
  return visxGroup(h, { className: cn("visx-rows", options.className) }).children(
    ticks.map((d, index) => {
      const y = (coerceNumber(scale(d)) ?? 0) + offset
      return visxLine(h, {
        from: { x: 0, y },
        to: { x: width, y },
        attrs: { stroke, "stroke-width": strokeWidth, "stroke-dasharray": strokeDasharray, ...(options.attrs ?? {}) }
      }).key(`row-line-${index}`)
    })
  )
}

/** visx `<GridColumns scale height>`. */
export const visxGridColumns = (h: AnyH, options: GridLineOptions & { height: number }) => {
  const { scale, height, stroke = "#eaf0f6", strokeWidth = 1, strokeDasharray, numTicks = 10, tickValues } = options
  const ticks = tickValues ?? ticksOf(scale, numTicks)
  const offset = bandwidthOf(scale) / 2
  return visxGroup(h, { className: cn("visx-columns", options.className) }).children(
    ticks.map((d, index) => {
      const x = (coerceNumber(scale(d)) ?? 0) + offset
      return visxLine(h, {
        from: { x, y: 0 },
        to: { x, y: height },
        attrs: { stroke, "stroke-width": strokeWidth, "stroke-dasharray": strokeDasharray, ...(options.attrs ?? {}) }
      }).key(`column-line-${index}`)
    })
  )
}

export interface PathOptions<T> {
  data: ReadonlyArray<T>
  x: (d: T, i: number, data: ReadonlyArray<T>) => number
  defined?: ((d: T, i: number, data: ReadonlyArray<T>) => boolean) | undefined
  curve?: CurveFactory | undefined
}

/** visx `LinePath`'s `d`. */
export function linePathD<T>(options: PathOptions<T> & { y: (d: T, i: number, data: ReadonlyArray<T>) => number }): string {
  const path = d3Line<T>().x(options.x as never).y(options.y as never)
  if (options.defined) path.defined(options.defined as never)
  if (options.curve) path.curve(options.curve)
  return path(options.data as Array<T>) || ""
}

/** visx `AreaClosed`'s `d` (`y0` defaults to `yScale.range()[0]`). */
export function areaClosedD<T>(
  options: PathOptions<T> & {
    y: (d: T, i: number, data: ReadonlyArray<T>) => number
    yScale: { range(): ReadonlyArray<number> }
    y0?: number | ((d: T, i: number, data: ReadonlyArray<T>) => number) | undefined
  }
): string {
  const path = d3Area<T>().x(options.x as never)
  if (options.defined) path.defined(options.defined as never)
  if (options.curve) path.curve(options.curve as never)
  if (options.y0 == null) path.y0(options.yScale.range()[0] as number)
  else path.y0(options.y0 as never)
  path.y1(options.y as never)
  return path(options.data as Array<T>) || ""
}

/** `<path class="visx-linepath" fill="transparent" stroke-linecap="round">` attributes. */
export const linePathAttrs = (d: string, className?: string | undefined, fill = "transparent") => ({
  class: cn("visx-linepath", className),
  d,
  fill,
  "stroke-linecap": "round"
})

/** `<path class="visx-area-closed">` attributes. */
export const areaClosedAttrs = (d: string, className?: string | undefined) => ({
  class: cn("visx-area-closed", className),
  d
})
