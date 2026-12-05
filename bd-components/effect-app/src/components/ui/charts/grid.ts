import { cn } from "@/lib/utils"
import { chartCssVars, yScaleFor, type AnyH, type ChartChild, type ChartCtx } from "./chart-context"
import { attrsOf } from "./chart-motion"
import { GridShimmerMount, gridShimmerEnabled, gridShimmerTransformAt } from "./use-grid-shimmer"
import { visxGridColumns, visxGridRows } from "./visx-shapes"
import { isLoadingChromePhase, isLoadingGridChromePhase } from "./y-domain-utils"

const DEFAULT_SHIMMER_LENGTH_PX = 140
const DEFAULT_SHIMMER_SPEED = 1
const DEFAULT_SHIMMER_STROKE = "color-mix(in oklch, var(--foreground) 68%, transparent)"

export interface GridProps {
  /** Show horizontal grid lines. Default: true */
  horizontal?: boolean
  /** Show vertical grid lines. Default: false */
  vertical?: boolean
  /** Number of horizontal grid lines. Default: 5 */
  numTicksRows?: number
  /** Number of vertical grid lines. Default: 10 */
  numTicksColumns?: number
  /** Explicit tick values for horizontal grid lines. Overrides numTicksRows. */
  rowTickValues?: number[]
  /** Grid line stroke color. Default: var(--chart-grid, var(--border)) */
  stroke?: string
  /** Grid stroke while loading chrome is active. Falls back to `stroke`. */
  loadingStroke?: string
  /** Grid line stroke opacity. Default: 1 */
  strokeOpacity?: number
  /** Grid line stroke width. Default: 1 */
  strokeWidth?: number
  /** Grid line dash array. Default: "4,4" for dashed lines */
  strokeDasharray?: string
  /** Horizontal row values rendered with alternate styling (e.g. zero baseline). */
  highlightRowValues?: number[]
  highlightRowStroke?: string
  highlightRowStrokeOpacity?: number
  highlightRowStrokeWidth?: number
  highlightRowStrokeDasharray?: string
  /** Enable horizontal fade effect on grid rows (fades at left/right). Default: true */
  fadeHorizontal?: boolean
  /** Enable vertical fade effect on grid columns (fades at top/bottom). Default: false */
  fadeVertical?: boolean
  /** Omit the first and last horizontal grid lines. Default: false */
  hideHorizontalEdgeLines?: boolean
  /** Omit the first and last vertical grid lines. Default: false */
  hideVerticalEdgeLines?: boolean
  /** Y-scale for horizontal grid lines. Default: primary (`"left"`) axis. */
  yAxisId?: string | number
  /** Animate a shimmer band across horizontal grid lines. Default: false */
  shimmer?: boolean
  shimmerStroke?: string
  /** Shimmer band width in pixels. Default: 140 */
  shimmerLength?: number
  /** Shimmer speed multiplier (higher = faster). Default: 1 */
  shimmerSpeed?: number
  /** Match loop timing to the loading line pulse (cycle + inter-loop pause). */
  shimmerSync?: boolean
}

function hideEdgeTicks<T>(ticks: T[], hideEdgeLines: boolean): T[] {
  if (!hideEdgeLines || ticks.length <= 2) return ticks
  return ticks.slice(1, -1)
}

function resolveRowTickValues(options: {
  hideHorizontalEdgeLines: boolean
  numTicksRows: number
  rowTickValues?: number[] | undefined
  yScale: { ticks?: (count: number) => number[] }
}): number[] | undefined {
  const { hideHorizontalEdgeLines, numTicksRows, rowTickValues, yScale } = options
  const ticks = rowTickValues ?? (yScale.ticks ? yScale.ticks(numTicksRows) : [])
  const filtered = hideEdgeTicks(ticks, hideHorizontalEdgeLines)
  if (filtered === ticks && !rowTickValues && !hideHorizontalEdgeLines) return undefined
  return filtered.length > 0 ? filtered : undefined
}

const fadeStops = (h: AnyH) => [
  h.stop.style({ stopColor: "white", stopOpacity: "0" }).attr("offset", "0%"),
  h.stop.style({ stopColor: "white", stopOpacity: "1" }).attr("offset", "10%"),
  h.stop.style({ stopColor: "white", stopOpacity: "1" }).attr("offset", "90%"),
  h.stop.style({ stopColor: "white", stopOpacity: "0" }).attr("offset", "100%")
]

export function Grid(props: GridProps = {}): ChartChild {
  return {
    kind: "Grid",
    layer: "clipExcluded",
    render: (h, ctx) => renderGrid(h, ctx, props)
  }
}

function renderGrid(h: AnyH, ctx: ChartCtx, props: GridProps) {
  const {
    horizontal = true,
    vertical = false,
    numTicksRows = 5,
    numTicksColumns = 10,
    rowTickValues,
    stroke = chartCssVars.grid,
    loadingStroke,
    strokeOpacity = 1,
    strokeWidth = 1,
    strokeDasharray = "4,4",
    highlightRowValues,
    highlightRowStroke = chartCssVars.foregroundMuted,
    highlightRowStrokeOpacity = 1,
    highlightRowStrokeWidth = 1,
    highlightRowStrokeDasharray = "0",
    fadeHorizontal = true,
    fadeVertical = false,
    hideHorizontalEdgeLines = false,
    hideVerticalEdgeLines = false,
    yAxisId,
    shimmer = false,
    shimmerStroke = DEFAULT_SHIMMER_STROKE,
    shimmerLength = DEFAULT_SHIMMER_LENGTH_PX,
    shimmerSpeed = DEFAULT_SHIMMER_SPEED,
    shimmerSync = false
  } = props
  const { xScale, innerWidth, innerHeight, chartPhase } = ctx
  const yScale = yScaleFor(ctx, yAxisId)
  const shimmerActive = shimmer && isLoadingChromePhase(chartPhase)
  const gridStroke = isLoadingGridChromePhase(chartPhase) && loadingStroke != null ? loadingStroke : stroke
  const shimmerEnabled = gridShimmerEnabled({ active: shimmerActive, shimmer, innerWidth })

  // Horizontal bar charts: the vertical grid uses the value scale (the y-scale).
  const columnScale = ctx.bar?.orientation === "horizontal" ? yScale : xScale
  const rowTickValuesResolved = resolveRowTickValues({ hideHorizontalEdgeLines, numTicksRows, rowTickValues, yScale })
  const columnTickValuesResolved =
    vertical && hideVerticalEdgeLines
      ? (() => {
          const ticks: Array<number | Date> = (columnScale as any).ticks?.(numTicksColumns) ?? []
          const filtered = hideEdgeTicks<number | Date>(ticks, true)
          return filtered.length > 0 ? filtered : undefined
        })()
      : undefined

  const hMaskId = `grid-rows-fade-${ctx.id}`
  const hGradientId = `${hMaskId}-gradient`
  const shimmerGradientId = `grid-shimmer-${ctx.id}`
  const vMaskId = `grid-cols-fade-${ctx.id}`
  const vGradientId = `${vMaskId}-gradient`

  const lineAttrs = { "stroke-opacity": strokeOpacity }
  return h.g.class("chart-grid").children(
    horizontal && fadeHorizontal
      ? h.defs.children(
          h.linearGradient.attrs({ id: hGradientId, x1: "0%", x2: "100%", y1: "0%", y2: "0%" }).children(fadeStops(h)),
          h.mask.attr("id", hMaskId).children(
            h.rect.attrs({ fill: `url(#${hGradientId})`, height: String(innerHeight), width: String(innerWidth), x: "0", y: "0" })
          )
        )
      : null,
    horizontal && shimmerEnabled
      ? h.defs.children(
          h.linearGradient
            .attrs({
              gradientTransform: gridShimmerTransformAt(0, shimmerLength, innerWidth),
              gradientUnits: "userSpaceOnUse",
              id: shimmerGradientId,
              x1: "0",
              x2: String(shimmerLength),
              y1: "0",
              y2: "0"
            })
            .onMount(
              GridShimmerMount({
                innerWidth,
                shimmerLength,
                shimmerSpeed,
                sync: shimmerSync,
                oneShot: false
              })
            )
            .children(
              h.stop.attrs({ offset: "0%", "stop-color": shimmerStroke, "stop-opacity": "0" }),
              h.stop.attrs({ offset: "35%", "stop-color": shimmerStroke, "stop-opacity": "0.45" }),
              h.stop.attrs({ offset: "50%", "stop-color": shimmerStroke, "stop-opacity": "1" }),
              h.stop.attrs({ offset: "65%", "stop-color": shimmerStroke, "stop-opacity": "0.45" }),
              h.stop.attrs({ offset: "100%", "stop-color": shimmerStroke, "stop-opacity": "0" })
            )
        )
      : null,
    vertical && fadeVertical
      ? h.defs.children(
          h.linearGradient.attrs({ id: vGradientId, x1: "0%", x2: "0%", y1: "0%", y2: "100%" }).children(fadeStops(h)),
          h.mask.attr("id", vMaskId).children(
            h.rect.attrs({ fill: `url(#${vGradientId})`, height: String(innerHeight), width: String(innerWidth), x: "0", y: "0" })
          )
        )
      : null,
    horizontal
      ? h.g
          .attrs(attrsOf({ mask: horizontal && fadeHorizontal ? `url(#${hMaskId})` : undefined }))
          .children(
            visxGridRows(h, {
              scale: yScale,
              stroke: gridStroke,
              strokeDasharray,
              strokeWidth,
              width: innerWidth,
              numTicks: rowTickValuesResolved ? undefined : numTicksRows,
              tickValues: rowTickValuesResolved,
              attrs: lineAttrs
            }),
            shimmerEnabled
              ? visxGridRows(h, {
                  scale: yScale,
                  stroke: `url(#${shimmerGradientId})`,
                  strokeDasharray,
                  strokeWidth,
                  width: innerWidth,
                  numTicks: rowTickValuesResolved ? undefined : numTicksRows,
                  tickValues: rowTickValuesResolved,
                  attrs: { "stroke-opacity": 1 }
                })
              : null
          )
      : null,
    horizontal && highlightRowValues && highlightRowValues.length > 0
      ? h.g.class("chart-grid-highlight-rows").children(
          highlightRowValues.map((value) => {
            const y = yScale(value)
            if (y == null || !Number.isFinite(y)) return null
            return h.line
              .attrs({
                stroke: highlightRowStroke,
                "stroke-dasharray": highlightRowStrokeDasharray,
                "stroke-opacity": String(highlightRowStrokeOpacity),
                "stroke-width": String(highlightRowStrokeWidth),
                x1: "0",
                x2: String(innerWidth),
                y1: String(y),
                y2: String(y)
              })
              .key(String(value))
          })
        )
      : null,
    vertical
      ? h.g
          .attrs(attrsOf({ mask: fadeVertical ? `url(#${vMaskId})` : undefined }))
          .children(
            visxGridColumns(h, {
              scale: columnScale,
              stroke,
              strokeDasharray,
              strokeWidth,
              height: innerHeight,
              numTicks: columnTickValuesResolved ? undefined : numTicksColumns,
              tickValues: columnTickValuesResolved,
              attrs: lineAttrs
            })
          )
      : null
  )
}

void cn
export default Grid
