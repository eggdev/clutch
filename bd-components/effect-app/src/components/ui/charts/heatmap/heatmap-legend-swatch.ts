import type { AnyH } from "../chart-context"
import { renderPatternPreset } from "../pattern-preset"
import {
  type HeatmapLevelStyle,
  heatmapLevelPatternId,
  heatmapLevelPatternRenderOptions,
  isHeatmapLevelPattern
} from "./heatmap-colors"

export function HeatmapLegendSwatch(
  h: AnyH,
  {
    level,
    style,
    cellSize,
    cornerRadius
  }: {
    level: number
    style: HeatmapLevelStyle
    cellSize: number
    cornerRadius: number
  }
) {
  const shellStyle = {
    width: `${cellSize}px`,
    height: `${cellSize}px`,
    borderRadius: `${cornerRadius}px`
  }

  if (isHeatmapLevelPattern(style) && style.pattern) {
    const patternId = heatmapLevelPatternId(level)
    const patternNode = renderPatternPreset(h, style.pattern, patternId, heatmapLevelPatternRenderOptions(style) as never)
    const opacity = style.patternOpacity ?? 1

    return h.span
      .attrs({ "aria-hidden": "true", class: "block shrink-0 overflow-hidden" })
      .style({ ...shellStyle, opacity: String(opacity) })
      .children(
        h.svg
          .attrs({ "aria-hidden": "true", class: "block size-full", viewBox: `0 0 ${cellSize} ${cellSize}` })
          .children(
            patternNode ? h.defs.children(patternNode as never) : null,
            h.rect.attrs({
              fill: patternNode ? `url(#${patternId})` : style.color,
              height: String(cellSize),
              rx: String(cornerRadius),
              ry: String(cornerRadius),
              width: String(cellSize)
            })
          )
      )
  }

  return h.span.attrs({ "aria-hidden": "true", class: "block shrink-0" }).style({
    ...shellStyle,
    backgroundColor: style.color,
    ...(level === 0 ? { border: `0.0625rem solid ${style.color}` } : {}),
    boxSizing: "border-box"
  })
}
