import type { AnyH, ChartCtx } from "./chart-context"

/** Fade dimming panes at the outer track ends: matches series edge fade (15%). */
const BRUSH_TRACK_OUTER_FADE = 0.15

export interface ChartBrushTrackOverlayStyle {
  /** Backdrop blur in px (0-5). Default: 1.5 */
  blurPx?: number
  /** Fade blur at the outer left/right track ends. Default: true */
  fadeOuterEdges?: boolean
}

function outsidePaneStyle(edge: "left" | "right", style: Required<ChartBrushTrackOverlayStyle>): string {
  const fadeStop = `${BRUSH_TRACK_OUTER_FADE * 100}%`
  let mask: string | undefined
  if (style.fadeOuterEdges) {
    mask =
      edge === "left"
        ? `linear-gradient(to right, transparent 0%, black ${fadeStop}, black 100%)`
        : `linear-gradient(to left, transparent 0%, black ${fadeStop}, black 100%)`
  }
  const parts = ["pointer-events:none"]
  if (style.blurPx > 0) parts.push(`backdrop-filter:blur(${style.blurPx}px)`, `-webkit-backdrop-filter:blur(${style.blurPx}px)`)
  if (mask) parts.push(`mask-image:${mask}`, `-webkit-mask-image:${mask}`)
  return parts.join(";")
}

export interface ChartBrushTrackOverlayProps extends ChartBrushTrackOverlayStyle {
  innerWidth: number
  innerHeight: number
  /** Pixel x of the selection start within the plot area. */
  selectionX0: number
  /** Pixel x of the selection end within the plot area. */
  selectionX1: number
}

/** The dimming panes either side of the selection (`z-[1]`, over the series, under the pills). */
export function ChartBrushTrackOverlay(h: AnyH, ctx: ChartCtx, props: ChartBrushTrackOverlayProps) {
  const { innerWidth, innerHeight, selectionX0, selectionX1, blurPx = 1.5, fadeOuterEdges = true } = props
  const overlayStyle: Required<ChartBrushTrackOverlayStyle> = {
    blurPx: Math.min(5, Math.max(0, blurPx)),
    fadeOuterEdges
  }
  const x0 = Math.max(0, Math.min(selectionX0, selectionX1, innerWidth))
  const x1 = Math.max(x0, Math.min(Math.max(selectionX0, selectionX1), innerWidth))
  const leftWidth = Math.max(0, x0)
  const rightWidth = Math.max(0, innerWidth - x1)
  if (leftWidth <= 0 && rightWidth <= 0) return null

  const plotLeft = ctx.margin.left
  const plotTop = ctx.margin.top
  const pane = (edge: "left" | "right", left: number, width: number) =>
    h.div
      .attr("class", "absolute")
      .attr(
        "style",
        `${outsidePaneStyle(edge, overlayStyle)};top:${plotTop}px;left:${left}px;width:${width}px;height:${innerHeight}px`
      )
      .key(`brush-track-${edge}`)
  return h.div
    .attrs({ "aria-hidden": "true", class: "pointer-events-none absolute inset-0 z-[1]" })
    .key("brush-track")
    .children(
      leftWidth > 0 ? pane("left", plotLeft, leftWidth) : null,
      rightWidth > 0 ? pane("right", plotLeft + x1, rightWidth) : null
    )
}

export default ChartBrushTrackOverlay
