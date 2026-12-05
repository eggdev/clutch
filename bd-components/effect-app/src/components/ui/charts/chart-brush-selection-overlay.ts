import type { AnyH, ChartCtx } from "./chart-context"
import { type PatternPresetId, type PatternPresetOptions, renderPatternPreset } from "./pattern-preset"

export type ChartBrushPatternPreset = PatternPresetId

export interface ChartBrushSelectionPattern extends PatternPresetOptions {
  preset: ChartBrushPatternPreset
  color: string
  opacity?: number
}

export interface ChartBrushSelectionOverlayProps {
  innerWidth: number
  innerHeight: number
  selectionX0: number
  selectionX1: number
  pattern?: ChartBrushSelectionPattern
}

/** Pattern fill between brush handles (`z-[1]`, above blur panes). */
export function ChartBrushSelectionOverlay(h: AnyH, ctx: ChartCtx, props: ChartBrushSelectionOverlayProps) {
  const { innerWidth, innerHeight, selectionX0, selectionX1, pattern } = props
  if (!pattern || pattern.preset === "none") return null

  const x0 = Math.max(0, Math.min(selectionX0, selectionX1, innerWidth))
  const x1 = Math.max(x0, Math.min(Math.max(selectionX0, selectionX1), innerWidth))
  const selectionWidth = x1 - x0
  if (selectionWidth <= 0) return null

  const patternId = `${ctx.id.replace(/:/g, "")}-brush-pattern`
  const patternNode = renderPatternPreset(h, pattern.preset, patternId, {
    color: pattern.color,
    ...(pattern.scale === undefined ? {} : { scale: pattern.scale }),
    ...(pattern.strokeWidth === undefined ? {} : { strokeWidth: pattern.strokeWidth }),
    ...(pattern.radius === undefined ? {} : { radius: pattern.radius }),
    ...(pattern.complement === undefined ? {} : { complement: pattern.complement }),
    ...(pattern.fill === undefined ? {} : { fill: pattern.fill }),
    ...(pattern.tileBackground === undefined ? {} : { tileBackground: pattern.tileBackground })
  })
  if (!patternNode) return null

  return h.svg
    .attrs({ "aria-hidden": "true", class: "pointer-events-none absolute inset-0 z-[1]", height: "100%", width: "100%" })
    .key("brush-selection-pattern")
    .children(
      h.defs.children(patternNode as never),
      h.rect.attrs({
        fill: `url(#${patternId})`,
        "fill-opacity": String(pattern.opacity ?? 1),
        height: String(innerHeight),
        width: String(selectionWidth),
        x: String(ctx.margin.left + x0),
        y: String(ctx.margin.top)
      })
    )
}

export default ChartBrushSelectionOverlay
