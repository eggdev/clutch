/**
 * Pattern presets (`pattern-preset.tsx`) with the slice of `@visx/pattern`
 * they use (`PatternLines`, `PatternCircles`, over `Pattern`), as the same SVG:
 * `<defs><pattern id patternUnits="userSpaceOnUse" width height>...`.
 * `renderPatternPreset` takes `h` first because it builds elements.
 */
import type { AnyH } from "./chart-context"
import { attrsOf } from "./chart-motion"

export const PATTERN_PRESET_IDS = [
  "none",
  "diagonal",
  "horizontal",
  "vertical",
  "cross",
  "dots",
  "circles",
  "accent"
] as const

export type PatternPresetId = (typeof PATTERN_PRESET_IDS)[number]

export interface PatternPresetOptions {
  color?: string | undefined
  scale?: number | undefined
  strokeWidth?: number | undefined
  radius?: number | undefined
  complement?: boolean | undefined
  fill?: string | undefined
  /** Dot grid only: when false, render hollow dots (stroke only). Default: true */
  dotFill?: boolean | undefined
  tileBackground?: string | undefined
}

/** Presets rendered with `PatternCircles`. */
export function isCirclePattern(preset: PatternPresetId): boolean {
  return preset === "circles" || preset === "dots"
}

export function patternPresetTileSize(
  preset: PatternPresetId,
  scale = 1
): { width: number; height: number; strokeWidth: number } {
  let base = { width: 6, height: 6, strokeWidth: 1 }
  if (preset === "dots") base = { width: 10, height: 10, strokeWidth: 0 }
  else if (preset === "cross") base = { width: 8, height: 8, strokeWidth: 1 }
  else if (preset === "circles") base = { width: 6, height: 6, strokeWidth: 1 }
  return { width: base.width * scale, height: base.height * scale, strokeWidth: base.strokeWidth * scale }
}

type Orientation = "horizontal" | "vertical" | "diagonal" | "diagonalRightToLeft"

function pathForOrientation(height: number, orientation: Orientation): string {
  switch (orientation) {
    case "horizontal":
      return `M 0,${height / 2} l ${height},0`
    case "diagonal":
      return `M 0,${height} l ${height},${-height} M ${-height / 4},${height / 4} l ${height / 2},${-height / 2}
             M ${(3 / 4) * height},${(5 / 4) * height} l ${height / 2},${-height / 2}`
    case "diagonalRightToLeft":
      return `M 0,0 l ${height},${height}
        M ${-height / 4},${(3 / 4) * height} l ${height / 2},${height / 2}
        M ${(3 / 4) * height},${-height / 4} l ${height / 2},${height / 2}`
    default:
      return `M ${height / 2}, 0 l 0, ${height}`
  }
}

interface Common {
  id: string
  height: number
  width: number
  strokeWidth: number
  background?: string
}

/** `Pattern`: `<defs><pattern>` around the tile content. */
const pattern = (h: AnyH, id: string, width: number, height: number, content: unknown[]) =>
  h.defs.children(
    h.el("pattern")
      .attrs({ height: String(height), id, patternUnits: "userSpaceOnUse", width: String(width) })
      .children(content as never)
  )

function patternLines(h: AnyH, common: Common, orientation: Orientation[], stroke: string, strokeWidth: number) {
  const { id, width, height, background } = common
  return pattern(h, id, width, height, [
    background
      ? h.rect.attrs({ class: "visx-pattern-line-background", fill: background, height: String(height), width: String(width) })
      : null,
    ...orientation.map((o, i) =>
      h.path
        .attrs({
          class: "visx-pattern-line",
          d: pathForOrientation(height, o),
          "shape-rendering": "auto",
          stroke,
          "stroke-linecap": "square",
          "stroke-width": String(strokeWidth)
        })
        .key(`visx-${id}-line-${o}-${i}`)
    )
  ])
}

function patternCircles(
  h: AnyH,
  common: Common,
  options: { radius: number; fill?: string | undefined; stroke?: string | undefined; strokeWidth?: number; complement?: boolean | undefined }
) {
  const { id, width, height, background } = common
  const { radius, fill, stroke, strokeWidth, complement } = options
  const corners: Array<[number, number]> = complement
    ? [[0, 0], [0, height], [width, 0], [width, height]]
    : []
  const circle = (cx: number, cy: number, cls: string) =>
    h.circle.attrs(attrsOf({ class: cls, cx, cy, fill, r: radius, stroke, "stroke-width": strokeWidth }))
  return pattern(h, id, width, height, [
    background ? h.rect.attrs({ fill: background, height: String(height), width: String(width) }) : null,
    circle(width / 2, height / 2, "visx-pattern-circle"),
    ...corners.map(([cx, cy]) =>
      circle(cx, cy, "visx-pattern-circle visx-pattern-circle-complement").key(`${id}-complement-${cx}-${cy}`)
    )
  ])
}

/** Renders a pattern definition (`<defs><pattern>`) for the preset, or `null` for `"none"`. */
export function renderPatternPreset(
  h: AnyH,
  preset: PatternPresetId,
  id: string,
  options: PatternPresetOptions = {}
) {
  if (preset === "none") return null
  const color = options.color ?? "var(--chart-1)"
  const scale = options.scale ?? 1
  const tile = patternPresetTileSize(preset, scale)
  const common: Common = {
    id,
    height: tile.height,
    width: tile.width,
    strokeWidth: tile.strokeWidth,
    ...(options.tileBackground ? { background: options.tileBackground } : {})
  }

  if (preset === "dots" || preset === "circles") {
    if (preset === "dots") {
      const radius = options.radius ?? Math.max(0.5, 1.5 * scale)
      const dotFillEnabled = options.dotFill !== false
      const dotFill = dotFillEnabled ? options.fill || color : undefined
      return patternCircles(h, common, {
        radius,
        fill: dotFill,
        stroke: dotFillEnabled && options.fill ? undefined : color,
        strokeWidth: dotFillEnabled && !options.fill ? (options.strokeWidth ?? 0) : (options.strokeWidth ?? 1),
        complement: options.complement
      })
    }
    return patternCircles(h, common, {
      radius: options.radius ?? 2 * scale,
      fill: options.fill || undefined,
      stroke: color,
      strokeWidth: options.strokeWidth ?? common.strokeWidth,
      complement: options.complement
    })
  }

  const strokeWidth = options.strokeWidth ?? tile.strokeWidth
  switch (preset) {
    case "diagonal":
      return patternLines(h, common, ["diagonal"], color, strokeWidth)
    case "horizontal":
      return patternLines(h, common, ["horizontal"], color, strokeWidth)
    case "vertical":
      return patternLines(h, common, ["vertical"], color, strokeWidth)
    case "cross":
      return patternLines(h, common, ["diagonal", "diagonalRightToLeft"], color, strokeWidth)
    case "accent":
      return patternLines(h, common, ["diagonal"], "oklch(0.75 0.2 322)", strokeWidth)
    default:
      return null
  }
}
