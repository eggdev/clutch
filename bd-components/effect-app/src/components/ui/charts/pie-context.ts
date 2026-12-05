/**
 * Pie chart types and theme. React shares the chart's state with `PieSlice`
 * and `PieCenter` through context (`usePie`); here a child is a descriptor
 * whose `render` / `center` gets the same values as `ctx`.
 */
import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"

// CSS variable references for pie chart theming
export const pieCssVars = {
  background: "var(--chart-background, var(--muted))",
  foreground: "var(--chart-foreground, var(--muted-foreground))",
  foregroundMuted:
    "var(--chart-foreground-muted, color-mix(in oklch, var(--muted-foreground) 45%, transparent))",
  label: "var(--chart-label, var(--muted-foreground))",
  // Default slice colors from chart palette
  slice1: "var(--chart-1)",
  slice2: "var(--chart-2)",
  slice3: "var(--chart-3)",
  slice4: "var(--chart-4)",
  slice5: "var(--chart-5)"
}

// Default slice color palette
export const defaultPieColors = [
  pieCssVars.slice1,
  pieCssVars.slice2,
  pieCssVars.slice3,
  pieCssVars.slice4,
  pieCssVars.slice5
]

export interface PieData {
  /** Display label for the slice */
  label: string
  /** Value for the slice (determines slice size relative to total) */
  value: number
  /** Optional color override - falls back to palette */
  color?: string | undefined
  /** Optional fill override for patterns/gradients (e.g., "url(#patternId)") */
  fill?: string | undefined
}

/** Arc data computed by the pie layout */
export interface PieArcData {
  data: PieData
  index: number
  startAngle: number
  endAngle: number
  padAngle: number
  value: number
}

/** What a pie child reads from the chart (`usePie()`). */
export interface PieCtx {
  /** Unique per chart instance (for DOM ids and anchors). */
  id: string
  data: PieData[]
  arcs: PieArcData[]
  size: number
  center: number
  outerRadius: number
  innerRadius: number
  padAngle: number
  cornerRadius: number
  hoverOffset: number
  hoveredIndex: number | null
  enterTransition: Transition | undefined
  enterStaggerScale: number
  /** Changes when the motion settings change. */
  replayKey: string
  totalValue: number
  getColor: (index: number) => string
  getFill: (index: number) => string
  geometryScrubbing: boolean
  scrubSlicePaths: readonly string[] | null
  /** Message constructors, so a child's handlers reach the chart. */
  msg: { Hovered: (payload: { index: number | null }) => unknown }
}

/**
 * A pie child: `PieSlice`, `PieCenter`, or a defs child (`ChartDefs(...)`,
 * the pattern and gradient helpers) whose layer is `defs`.
 */
export interface PieChild {
  readonly kind: string
  readonly layer: "defs" | "svg" | "center"
  readonly render?: ((h: AnyH, ctx: any, index: number) => unknown) | undefined
}
