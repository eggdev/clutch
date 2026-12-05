import { type ChartChild, type ChartCtx } from "./chart-context"
import { type AnyH } from "./chart-context"
import { areaClosedAttrs, areaClosedD, type CurveFactory, curveMonotoneX } from "./visx-shapes"

export interface PatternAreaProps {
  /** Key in data to use for y values */
  dataKey: string
  /** Fill color or pattern URL (e.g. `url(#pattern-id)`) */
  fill: string
  /** Curve function. Default: curveMonotoneX */
  curve?: CurveFactory | undefined
  /** @deprecated Pattern fill is not clip-revealed; only the stroke `Area` animates. */
  animate?: boolean | undefined
}

/** Filled area using an SVG pattern (`url(#id)`). Pair with a pattern def and an `Area` with `fillOpacity: 0` for the stroke line. */
export function renderPatternArea(h: AnyH, ctx: ChartCtx, props: PatternAreaProps) {
  const { dataKey, fill, curve = curveMonotoneX } = props
  const { renderData, xScale, yScale, xAccessor } = ctx
  const d = areaClosedD({
    data: renderData,
    curve,
    x: (row) => xScale(xAccessor(row as Record<string, unknown>)) ?? 0,
    y: (row) => {
      const v = (row as Record<string, unknown>)[dataKey]
      return typeof v === "number" ? (yScale(v) ?? 0) : 0
    },
    yScale: yScale as never
  })
  return h.path.attrs({ ...areaClosedAttrs(d), fill })
}

export function PatternArea(props: PatternAreaProps): ChartChild {
  return {
    kind: "PatternArea",
    layer: "pre",
    props,
    render: (h, ctx) => renderPatternArea(h, ctx, props)
  }
}

export default PatternArea
