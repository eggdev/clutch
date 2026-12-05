/**
 * Ring chart types and theme. React shares the chart's state with `Ring` and
 * `RingCenter` through context (`useRing`); here a child is a descriptor whose
 * `render` gets the same values as `ctx`.
 */
import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"

// CSS variable references for ring chart theming
export const ringCssVars = {
  background: "var(--chart-background, var(--muted))",
  foreground: "var(--chart-foreground, var(--muted-foreground))",
  foregroundMuted:
    "var(--chart-foreground-muted, color-mix(in oklch, var(--muted-foreground) 45%, transparent))",
  label: "var(--chart-label, var(--muted-foreground))",
  ringBackground: "var(--border)",
  // Default ring colors from chart palette
  ring1: "var(--chart-1)",
  ring2: "var(--chart-2)",
  ring3: "var(--chart-3)",
  ring4: "var(--chart-4)",
  ring5: "var(--chart-5)"
}

// Default ring color palette
export const defaultRingColors = [
  ringCssVars.ring1,
  ringCssVars.ring2,
  ringCssVars.ring3,
  ringCssVars.ring4,
  ringCssVars.ring5
]

export interface RingData {
  /** Display label for the ring */
  label: string
  /** Current value */
  value: number
  /** Maximum value (determines progress percentage) */
  maxValue: number
  /** Optional color override - falls back to palette */
  color?: string | undefined
}

/**
 * Stable pointer hit area for ring `index`.
 *
 * The visible ring scales on hover, so using it as the hit target creates a
 * feedback loop at its edges (hover -> grow -> pointer leaves -> shrink -> hover).
 * The hit band is static and extends half the ring gap on each side, so
 * neighbouring bands share an edge: no overlap and no dead gap between rings.
 */
export function getRingHitRadii(
  index: number,
  baseInnerRadius: number,
  strokeWidth: number,
  ringGap: number
): { innerRadius: number; outerRadius: number } {
  const halfGap = Math.max(0, ringGap) / 2
  const bandInner = baseInnerRadius + index * (strokeWidth + ringGap)
  return {
    innerRadius: Math.max(0, bandInner - halfGap),
    outerRadius: bandInner + strokeWidth + halfGap
  }
}

/** What a ring child reads from the chart (`useRing()`). */
export interface RingCtx {
  /** Unique per chart instance (for DOM ids and anchors). */
  id: string
  data: RingData[]
  size: number
  center: number
  strokeWidth: number
  ringGap: number
  baseInnerRadius: number
  hoveredIndex: number | null
  enterTransition: Transition | undefined
  enterStaggerScale: number
  totalValue: number
  getColor: (index: number) => string
  getRingRadii: (index: number) => { innerRadius: number; outerRadius: number }
  startAngle: number
  endAngle: number
  geometryScrubbing: boolean
  /** Message constructors, so a child's handlers reach the chart. */
  msg: { Hovered: (payload: { index: number | null }) => unknown }
}

/** A ring child: `Ring`, `RingCenter`, or a defs child whose layer is `defs`. */
export interface RingChild {
  readonly kind: string
  readonly layer: "defs" | "svg" | "center"
  readonly render?: ((h: AnyH, ctx: any, index: number) => unknown) | undefined
}
