/**
 * Radar chart types and theme. React shares the chart's state with the radar
 * children through context (`useRadar`); here a child is a descriptor whose
 * `render` gets the same values as `ctx`.
 */
import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"

// CSS variable references for radar chart theming
export const radarCssVars = {
  background: "var(--chart-background, var(--muted))",
  foreground: "var(--chart-foreground, var(--muted-foreground))",
  foregroundMuted:
    "var(--chart-foreground-muted, color-mix(in oklch, var(--muted-foreground) 45%, transparent))",
  label: "var(--chart-label, oklch(0.65 0.01 260))",
  grid: "var(--chart-grid, var(--border))",
  border: "var(--border)",
  // Default radar colors from chart palette
  area1: "var(--chart-1)",
  area2: "var(--chart-2)",
  area3: "var(--chart-3)",
  area4: "var(--chart-4)",
  area5: "var(--chart-5)"
}

// Default radar color palette
export const defaultRadarColors = [
  radarCssVars.area1,
  radarCssVars.area2,
  radarCssVars.area3,
  radarCssVars.area4,
  radarCssVars.area5
]

export interface RadarMetric {
  /** Unique key for the metric */
  key: string
  /** Display label for the metric */
  label: string
}

export interface RadarData {
  /** Display label for this data series */
  label: string
  /** Color for this data series (defaults to chart-1 through chart-5) */
  color?: string | undefined
  /** Metric values (key -> value, normalized 0-100) */
  values: Record<string, number>
}

/** What a radar child reads from the chart (`useRadar()`). */
export interface RadarCtx {
  /** Unique per chart instance (for DOM ids and anchors). */
  id: string
  data: RadarData[]
  metrics: RadarMetric[]
  size: number
  radius: number
  levels: number
  hoveredIndex: number | null
  animate: boolean
  /** Total enter animation budget in ms */
  enterDurationMs: number
  /** Scales stagger delays between grid / campaigns / metrics */
  staggerScale: number
  /** Motion enter transition (spring or cubic-bezier tween). */
  enterTransition: Transition | undefined
  /** Changes when motion settings change: replays enter animations. */
  motionReplayKey: string
  getColor: (index: number) => string
  getAngle: (metricIndex: number) => number
  getPointPosition: (metricIndex: number, value: number) => { x: number; y: number }
  yScale: (value: number) => number
  /** Message constructors, so a child's handlers reach the chart. */
  msg: { Hovered: (payload: { index: number | null }) => unknown }
}

/** A radar child: `RadarGrid`, `RadarAxis`, `RadarLabels`, `RadarArea`. */
export interface RadarChild {
  readonly kind: string
  readonly layer: "defs" | "svg" | "center"
  readonly render?: ((h: AnyH, ctx: any, index: number) => unknown) | undefined
}
