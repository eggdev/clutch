/**
 * Chart defs: gradients and `@visx/pattern` patterns that live in the chart's
 * `<defs>`. React sorts children into defs by their display name (`Gradient`,
 * `Pattern`, `Lines`, ...); here a defs child is a descriptor with
 * `layer: "defs"`, which `ChartDefs` builds from a render function.
 *
 * ```ts
 * ChartDefs((h) => PatternLines(h, { id: "hatch", width: 6, height: 6, stroke, strokeWidth: 1, orientation: ["diagonal"] }))
 * ```
 */
import type { AnyH, ChartChild } from "./chart-context"

/** A child that draws into the chart's `<defs>`. */
export function ChartDefs(render: (h: AnyH) => unknown, kind = "ChartDefs"): ChartChild {
  return { kind, layer: "defs", render: (h) => render(h) }
}

/** `getChartChildComponentName`: the descriptor's kind. */
export const getChartChildKind = (child: ChartChild): string => child.kind

const VISX_PATTERN_KINDS = new Set(["Lines", "Circles", "Waves", "Hexagons", "Path", "Pattern"])

/** Whether a child is a pattern definition (by kind: `*Pattern*` or a visx short name). */
export const isPatternDefChild = (child: ChartChild): boolean =>
  child.kind.includes("Pattern") || VISX_PATTERN_KINDS.has(child.kind)

/** Whether a child is a gradient definition. */
export const isGradientDefChild = (child: ChartChild): boolean => child.kind.includes("Gradient")

/** Whether a child belongs in the chart's `<defs>`. */
export const isChartDefsChild = (child: ChartChild): boolean =>
  child.layer === "defs" || isPatternDefChild(child) || isGradientDefChild(child)

/** Splits defs children into pattern defs and gradient defs. */
export function partitionChartDefChildren(defs: ReadonlyArray<ChartChild>): {
  patternDefNodes: ChartChild[]
  gradientDefNodes: ChartChild[]
} {
  const patternDefNodes: ChartChild[] = []
  const gradientDefNodes: ChartChild[] = []
  for (const node of defs) {
    if (isPatternDefChild(node)) patternDefNodes.push(node)
    else gradientDefNodes.push(node)
  }
  return { patternDefNodes, gradientDefNodes }
}

/** The defs children among `children`, in order. */
export const collectChartDefsChildren = (children: ReadonlyArray<ChartChild | null | undefined | false>): ChartChild[] =>
  children.filter((child): child is ChartChild => Boolean(child) && isChartDefsChild(child as ChartChild))
