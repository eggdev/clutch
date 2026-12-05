import type { AnyH, ChartCtx } from "./chart-context"

/** Matches shadcn `ResizableHandle` withHandle pill (`h-6 w-1 rounded-lg`). */
const HANDLE_HEIGHT_PX = 24
const HANDLE_WIDTH_PX = 4

export interface ChartBrushHandleOverlayProps {
  innerWidth: number
  innerHeight: number
  /** Pixel x of the selection start within the plot area. */
  selectionX0: number
  /** Pixel x of the selection end within the plot area. */
  selectionX1: number
}

/**
 * The brush's resize pills, above the blur panes (`z-[2]`). The invisible hit
 * targets they stand for are the `visx-brush-handle-*` rects in the plot
 * (`brushGroup` in `visx-brush.ts`, `renderChartBrushHandle`'s output).
 */
export function ChartBrushHandleOverlay(h: AnyH, ctx: ChartCtx, props: ChartBrushHandleOverlayProps) {
  const { innerWidth, innerHeight, selectionX0, selectionX1 } = props
  const x0 = Math.max(0, Math.min(selectionX0, selectionX1, innerWidth))
  const x1 = Math.max(x0, Math.min(Math.max(selectionX0, selectionX1), innerWidth))
  const edges = x0 === x1 ? [x0] : [x0, x1]

  const plotLeft = ctx.margin.left
  const plotTop = ctx.margin.top
  const handleTop = plotTop + (innerHeight - HANDLE_HEIGHT_PX) / 2

  return h.div
    .attrs({ "aria-hidden": "true", class: "pointer-events-none absolute inset-0 z-[2]" })
    .key("brush-handles")
    .children(
      edges.map((edgeX, i) =>
        h.div
          .attr("class", "absolute shrink-0 rounded-lg")
          .attr(
            "style",
            `top:${handleTop}px;left:${plotLeft + edgeX - HANDLE_WIDTH_PX / 2}px;width:${HANDLE_WIDTH_PX}px;height:${HANDLE_HEIGHT_PX}px;background-color:var(--chart-brush-border, var(--border))`
          )
          .key(`brush-handle-${i}`)
      )
    )
}

export default ChartBrushHandleOverlay
