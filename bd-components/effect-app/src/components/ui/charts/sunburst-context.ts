/**
 * Sunburst chart types and theme. React shares the chart's state with the
 * sunburst children through context (`useSunburstStable`, `useSunburstHover`);
 * here a child is a descriptor whose `render` gets the same values as `ctx`.
 */
import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"
import type { ArcDatum, Focus, SunburstEnterTiming } from "./sunburst"
import type { SunburstNode } from "./sunburst-data"

export const sunburstCssVars = {
  background: "var(--chart-background, var(--muted))",
  foreground: "var(--chart-foreground, var(--muted-foreground))",
  foregroundMuted:
    "var(--chart-foreground-muted, color-mix(in oklch, var(--muted-foreground) 45%, transparent))",
  label: "var(--chart-label, var(--muted-foreground))",
  ring: "var(--chart-background, var(--muted))",
  slice1: "var(--chart-1)",
  slice2: "var(--chart-2)",
  slice3: "var(--chart-3)",
  slice4: "var(--chart-4)",
  slice5: "var(--chart-5)"
}

export const defaultSunburstColors = [
  sunburstCssVars.slice1,
  sunburstCssVars.slice2,
  sunburstCssVars.slice3,
  sunburstCssVars.slice4,
  sunburstCssVars.slice5
]

const OPACITY_STEP = 0.15
const OPACITY_FLOOR = 0.45

/** Relative depth within the current focus view (1 = innermost visible ring). */
export function opacityForRelativeDepth(relativeDepth: number): number {
  if (relativeDepth <= 1) return 1
  return Math.max(OPACITY_FLOOR, 1 - (relativeDepth - 1) * OPACITY_STEP)
}

/** What a sunburst child reads from the chart (`useSunburstStable()` + `useSunburstHover()`). */
export interface SunburstCtx {
  /** Unique per chart instance (for DOM ids and anchors). */
  id: string
  data: SunburstNode
  arcs: ArcDatum[]
  focusById: Map<string, Focus>
  rootId: string
  maxDepth: number
  radius: number
  size: number

  focus: Focus
  prevFocus: Focus
  focusId: string

  zoomT: number
  enterTiming: SunburstEnterTiming
  skipEnterAnimation: boolean
  growAmountForArc: (arcId: string) => number

  getColor: (categoryIndex: number, nodeColor?: string) => string
  getFill: (arcIndex: number, fillOverride?: string, colorOverride?: string) => string
  getFillOpacity: (relativeDepth: number, override?: number) => number

  isRelated: (arc: ArcDatum) => boolean
  isDescendant: (arc: ArcDatum, ancestorId: string) => boolean

  enterTransition: Transition | undefined
  enterStaggerScale: number
  playKey: number
  hoverPop: number
  maxExpandedThickness: number

  hoveredArcIndex: number | null
  hoveredArc: ArcDatum | null

  /** Message constructors, so a child's handlers reach the chart (`zoomTo`, `setHoveredArc`). */
  msg: {
    Hovered: (payload: { index: number | null }) => unknown
    ZoomTo: (payload: { id: string }) => unknown
  }
}

/**
 * A sunburst child: segments, labels and center draw in the svg; the
 * breadcrumb draws above it and the hint below it (outside the svg).
 */
export interface SunburstChild {
  readonly kind: string
  readonly layer: "defs" | "svg" | "top" | "bottom"
  /** The arc a `SunburstSegment` draws (the chart orders segments by it). */
  readonly index?: number | undefined
  readonly render?: ((h: AnyH, ctx: any, index: number) => unknown) | undefined
}
