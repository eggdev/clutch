import type { AnyH } from "./chart-context"
import { visxGridColumns, visxGridRows } from "./visx-shapes"

export interface ChartGridProps {
  /** Unique id for the fade mask (a stable string per chart). */
  id: string
  /** Width of the grid area */
  width: number
  /** Height of the grid area */
  height: number
  /** X scale (time scale) */
  xScale: any
  /** Y scale (linear scale) */
  yScale: any
  /** Show horizontal grid lines. Default: true */
  showRows?: boolean | undefined
  /** Show vertical grid lines. Default: false */
  showColumns?: boolean | undefined
  /** Number of horizontal grid lines. Default: 5 */
  numTicksRows?: number | undefined
  /** Number of vertical grid lines. Default: 10 */
  numTicksColumns?: number | undefined
  /** Grid line stroke color. Default: var(--chart-grid, var(--border)) */
  stroke?: string | undefined
  /** Grid line stroke opacity. Default: 1 */
  strokeOpacity?: number | undefined
  /** Grid line stroke width. Default: 1 */
  strokeWidth?: number | undefined
  /** Grid line dash array. Default: "4,4" for dashed lines */
  strokeDasharray?: string | undefined
  /** Enable horizontal fade effect on grid rows. Default: true */
  fadeRows?: boolean | undefined
}

/** Standalone grid with explicit scales (outside a chart's context): `ChartGrid(h, { id, width, height, xScale, yScale })`. */
export function ChartGrid(h: AnyH, props: ChartGridProps) {
  const {
    id,
    width,
    height,
    xScale,
    yScale,
    showRows = true,
    showColumns = false,
    numTicksRows = 5,
    numTicksColumns = 10,
    stroke = "var(--chart-grid, var(--border))",
    strokeOpacity = 1,
    strokeWidth = 1,
    strokeDasharray = "4,4",
    fadeRows = true
  } = props
  const maskId = `chart-grid-rows-fade-${id}`
  const gradientId = `${maskId}-gradient`
  const stop = (offset: string, opacity: string) =>
    h.stop.style({ stopColor: "white", stopOpacity: opacity }).attr("offset", offset)
  const lineAttrs = { "stroke-opacity": strokeOpacity }

  return h.g.class("chart-grid").children(
    showRows && fadeRows
      ? h.defs.children(
          h.linearGradient
            .attrs({ id: gradientId, x1: "0%", x2: "100%", y1: "0%", y2: "0%" })
            .children(stop("0%", "0"), stop("10%", "1"), stop("90%", "1"), stop("100%", "0")),
          h.mask
            .attr("id", maskId)
            .children(h.rect.attrs({ fill: `url(#${gradientId})`, height: String(height), width: String(width), x: "0", y: "0" }))
        )
      : null,
    showRows
      ? h.g
          .attrs(fadeRows ? { mask: `url(#${maskId})` } : {})
          .children(
            visxGridRows(h, { scale: yScale, stroke, strokeDasharray, strokeWidth, width, numTicks: numTicksRows, attrs: lineAttrs })
          )
      : null,
    showColumns
      ? visxGridColumns(h, { scale: xScale, stroke, strokeDasharray, strokeWidth, height, numTicks: numTicksColumns, attrs: lineAttrs })
      : null
  )
}

export default ChartGrid
