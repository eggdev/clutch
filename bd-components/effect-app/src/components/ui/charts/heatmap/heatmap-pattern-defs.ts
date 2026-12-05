import type { AnyH } from "../chart-context"
import { renderPatternPreset } from "../pattern-preset"
import {
  type HeatmapLevelStyles,
  heatmapLevelPatternId,
  heatmapLevelPatternRenderOptions,
  isHeatmapLevelPattern
} from "./heatmap-colors"

export function HeatmapPatternDefs(h: AnyH, levelStyles: HeatmapLevelStyles) {
  const nodes = levelStyles.flatMap((style, level) => {
    if (!isHeatmapLevelPattern(style)) {
      return []
    }

    const id = heatmapLevelPatternId(level)
    const pattern = style.pattern
    if (!pattern) {
      return []
    }

    const node = renderPatternPreset(h, pattern, id, heatmapLevelPatternRenderOptions(style) as never)

    return node ? [(node as { key: (k: string) => unknown }).key(id)] : []
  })

  if (nodes.length === 0) {
    return null
  }

  return h.defs.children(nodes as never)
}
