import { geoGraticule } from "d3-geo"
import type { ChoroplethChild } from "./choropleth-context"
import { visxGroup } from "../visx-shapes"

export interface ChoroplethGraticuleProps {
  /** Stroke color for graticule lines. Default: oklch(1 0 0 / 0.1) */
  stroke?: string | undefined
  /** Stroke width for graticule lines. Default: 0.5 */
  strokeWidth?: number | undefined
  /** Step intervals for graticule lines [longitude, latitude] in degrees. Default: [10, 10] */
  step?: [number, number] | undefined
}

/** `ChoroplethGraticule({ stroke?, strokeWidth?, step? })`: visx `<Graticule graticule={...}>` over the chart's path. */
export function ChoroplethGraticule({
  stroke = "oklch(1 0 0 / 0.1)",
  strokeWidth = 0.5,
  step
}: ChoroplethGraticuleProps = {}): ChoroplethChild {
  return {
    kind: "ChoroplethGraticule",
    render: (h, ctx) => {
      const graticule = geoGraticule()
      if (step) graticule.step(step)
      return visxGroup(h, { className: "visx-geo-graticule" }).children(
        h.path.attrs({
          d: ctx.rawPathGenerator(graticule()) || "",
          fill: "none",
          stroke,
          "stroke-width": String(strokeWidth)
        })
      )
    }
  }
}

ChoroplethGraticule.displayName = "ChoroplethGraticule"

export default ChoroplethGraticule
