/**
 * Chart context. The React library publishes this through two React contexts
 * (a stable slice and a hover slice). Here the chart view builds one plain
 * `ChartCtx` per render and hands it to each child's `render(h, ctx)`, so
 * there is nothing to subscribe to.
 */
import type { Html } from "effect/ui/html"
import type { Transition } from "@/lib/motion"
import type { ChartMessage } from "./chart-message"
import type { ChartPhase, ChartStatus } from "./chart-phase"
import { scaleLinear, type ScaleBand, type ScaleLinear, type ScaleTime } from "./visx-scale"
import { DEFAULT_Y_AXIS_ID } from "./y-axis-scales"
import type { YDomain } from "./y-domain-utils"

// CSS variable references for theming
export const chartCssVars = {
  background: "var(--chart-background, var(--muted))",
  foreground: "var(--chart-foreground, var(--muted-foreground))",
  foregroundMuted: "var(--chart-foreground-muted, color-mix(in oklch, var(--muted-foreground) 45%, transparent))",
  label: "var(--chart-label, var(--muted-foreground))",
  linePrimary: "var(--chart-line-primary, var(--chart-1))",
  lineSecondary: "var(--chart-line-secondary, var(--chart-2))",
  crosshair: "var(--chart-crosshair, color-mix(in oklch, var(--foreground) 40%, transparent))",
  grid: "var(--chart-grid, var(--border))",
  indicatorColor: "var(--chart-indicator-color, var(--foreground))",
  indicatorSecondaryColor: "var(--chart-indicator-secondary-color, var(--background))",
  markerBackground: "var(--chart-marker-background, var(--muted))",
  markerBorder: "var(--chart-marker-border, var(--border))",
  markerForeground: "var(--chart-marker-foreground, var(--foreground))",
  badgeBackground: "var(--chart-marker-badge-background, var(--foreground))",
  badgeForeground: "var(--chart-marker-badge-foreground, var(--background))",
  segmentBackground: "var(--chart-segment-background, color-mix(in oklch, var(--foreground) 5%, transparent))",
  segmentLine: "var(--chart-segment-line, color-mix(in oklch, var(--foreground) 25%, transparent))",
  brushBorder: "var(--chart-brush-border, var(--border))",
  tooltipBackground: "var(--chart-tooltip-background, var(--popover))"
}

/** Default scatter series colors from the chart palette (`--chart-1` ... `--chart-5`). */
export const defaultScatterColors = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)"
] as const

export interface Margin {
  top: number
  right: number
  bottom: number
  left: number
}

export interface TooltipData {
  /** The data point being hovered */
  point: Record<string, unknown>
  /** Index in the data array */
  index: number
  /** X position in pixels (relative to chart area) */
  x: number
  /** Y positions for each line, keyed by dataKey */
  yPositions: Record<string, number>
  /** X positions for each series (for grouped bars), keyed by dataKey */
  xPositions?: Record<string, number>
  /** Series whose point is hovered when hover snaps to the nearest point. */
  activeDataKey?: string
}

export interface LineConfig {
  dataKey: string
  stroke: string
  strokeWidth: number
  /** Scale group id (Recharts `yAxisId`). Default: `"left"`. */
  yAxisId?: string | number | undefined
}

/** Y-domain and tooltip inputs collected from a `<Band>` child. */
export interface BandConfig {
  yAxisId: string
  upperKey: string
  lowerKey: string
  /** Tooltip swatch / edge-dot colour (the band's `fill`). */
  color: string
  /** Tooltip row label. */
  label: string
  /** Whether the band adds a range row and edge dots to `ChartTooltip`. */
  showInTooltip: boolean
}

/** A reference band (`<ReferenceArea>`): drives y-axis label colors in range. */
export interface ReferenceAreaConfig {
  yAxisId?: string | number | undefined
  y1?: number | undefined
  y2?: number | undefined
  axisLabelColor?: string | undefined
}

export interface ChartSelection {
  startX: number
  endX: number
  startIndex: number
  endIndex: number
  active: boolean
}

/** Where a child draws: the same five slots the React shell sorts `children` into. */
export type ChartLayer = "defs" | "clipExcluded" | "underlay" | "pre" | "post"

export type AnyH = Html.H<any>

/**
 * A chart child. In React the shell inspects `child.type.displayName` to sort
 * children into layers; here each child factory (`Line(...)`, `Grid(...)`)
 * returns a descriptor that says its layer and how to render itself.
 */
export interface ChartChild {
  readonly kind: string
  readonly layer: ChartLayer
  /** Series config contributed to `lines` (drives the shared y-domain and tooltip). */
  readonly series?: LineConfig | undefined
  /** `<Band>` config (extends the y-domain and the tooltip, is not a series). */
  readonly band?: BandConfig | undefined
  readonly referenceArea?: ReferenceAreaConfig | undefined
  /** `<ProjectionLine>` config: merged into the x-domain max and the y-domain by the shell (`projection-config.ts`). */
  readonly projection?: any
  /** The factory's own props, for a sibling that reads them (`AreaChart` builds `AreaValueLabels` from its `Area`s). */
  readonly props?: unknown
  /** Owner callback of `onLoadingPulseCycleComplete`: returns the owner's message. Called by the shell on each pulse cycle of this series. */
  readonly onPulseCycle?: (() => unknown) | undefined
  /** Owner callback for what this child reports through `BrushUpdated` (the brush's `onSelectionChange`): returns the owner's message. */
  readonly onEvent?: ((payload: any) => unknown) | undefined
  /** SVG content inside the plot `<svg>`. */
  /** `index` is the child's position in the chart's `children`: a stable per-instance slot for keys and DOM ids. */
  readonly render?: ((h: AnyH, ctx: ChartCtx, index: number) => any) | undefined
  /** HTML content portalled into the chart container (axes, tooltip). */
  readonly overlay?: ((h: AnyH, ctx: ChartCtx) => any) | undefined
}

/** Bar-chart layout (`BarChart`): the band scale and what `Bar`, the bar axes and `ChartTooltip` read from it. */
export interface BarCtx {
  barScale: ScaleBand<string>
  bandWidth: number
  barXAccessor: (d: Record<string, unknown>) => string
  orientation: "vertical" | "horizontal"
  stacked: boolean
  /** Per-row cumulative offsets when stacked (data index -> dataKey -> offset). */
  stackOffsets: Map<number, Map<string, number>> | undefined
  squareSnap?: { squareGap: number; groupGap?: number; fit?: boolean } | undefined
  /** Index of the hovered bar row, or null. */
  hoveredBarIndex: number | null
}

/** `ComposedChart` bar layout (`SeriesBar`). */
export interface ComposedCtx {
  /** `SeriesBar` dataKeys in tree order, for grouped columns at each x. */
  barDataKeys: string[]
  barSize?: number | undefined
  maxBarSize?: number | undefined
  /** Gap between grouped `SeriesBar` columns in px. */
  barGap?: number | undefined
  stacked: boolean
  stackOffsets: Map<number, Map<string, number>> | undefined
  stackGap?: number | undefined
}

export interface ChartCtx {
  // Data
  data: Record<string, unknown>[]
  /** Decimated subset for SVG path rendering; equals `data` when no decimation is needed. */
  renderData: Record<string, unknown>[]

  // Scales
  xScale: ScaleTime<number>
  /** Primary (left) y-scale: alias for `yScales[DEFAULT_Y_AXIS_ID]`. */
  yScale: ScaleLinear<number>
  yScales: Record<string, ScaleLinear<number>>

  // Dimensions
  width: number
  height: number
  innerWidth: number
  innerHeight: number
  margin: Margin
  columnWidth: number

  // Series
  lines: LineConfig[]
  bands: BandConfig[]
  referenceAreas: ReferenceAreaConfig[]

  // Lifecycle
  chartPhase: ChartPhase
  chartStatus: ChartStatus
  loadingLabel?: string | undefined
  yDomainTweenDuration: number
  yDomainSkeletonByAxis: Record<string, YDomain>
  yDomainTargetByAxis: Record<string, YDomain>
  isLoaded: boolean
  animationDuration: number
  animationEasing?: string | undefined
  enterTransition?: Transition | undefined
  revealEpoch: number
  /** Increments when the loading sweep's silhouette should re-randomize. */
  sweepTick: number

  xAccessor: (d: Record<string, unknown>) => Date
  dateLabels: ArrayLike<string> & { readonly length: number }
  xDomain?: [Date, Date] | undefined
  xDomainSlotCount?: number | undefined

  // Hover state
  tooltipData: TooltipData | null
  /** The tooltip at the start of this hover (elements render it, springs follow `tooltipData`). */
  anchor: TooltipData | null
  /** Like `anchor`, but kept while the tooltip box fades out. */
  boxAnchor: TooltipData | null
  /** Last non-null tooltip, for the box while it fades out. */
  lastTooltip: TooltipData | null
  /** Whether the tooltip box element is mounted (visible or fading out). */
  boxMounted: boolean
  boxFlip: { flipped: boolean | null; key: number }
  selection: ChartSelection | null
  /** Index of the legend item the pointer is over (a `ChartLegend` sibling owns this). */
  legendHoveredIndex: number | null
  /** State of children that keep their own (the brush), by child kind. */
  brush: Record<string, unknown>

  // Chart-level plumbing
  /** The chart's messages, for children that mount something that reports back. */
  msg: ChartMessageConstructors
  /** A unique id prefix for this chart instance. */
  id: string
  /** Whether the pointer is currently interactive (loaded and resting). */
  canInteract: boolean
  /** Set by `BarChart`: the band scale and bar layout (`barScale`, `bandWidth`, `orientation`, ...). */
  bar?: BarCtx | undefined
  /** Set by `ComposedChart`: the `SeriesBar` layout. */
  composed?: ComposedCtx | undefined
  /** Set by `CandlestickChart`: the candle body width. */
  candle?: { bandWidth: number } | undefined
  /** Set by `ScatterChart` with `jitter`: the offsets `Scatter` applies to points (the React `ScatterJitterContext`). */
  jitter?: { x: number; y: number; seed: number } | null | undefined
  /** Set by `ScatterChart` with `jitter`: hover snaps to the nearest point, so the tooltip follows it. */
  nearestPointHover?: boolean | undefined
}

export type ChartMessageConstructors = {
  readonly [K in ChartMessage["_tag"]]: (
    ...args: any[]
  ) => ChartMessage
}

export type { ScaleBand }

const axisId = (yAxisId?: string | number): string =>
  yAxisId == null || yAxisId === "" ? DEFAULT_Y_AXIS_ID : String(yAxisId)

/** Y-scale for a series axis (`yAxisId` on Line / Area / YAxis). */
export function yScaleFor(ctx: Pick<ChartCtx, "yScales" | "yScale">, yAxisId?: string | number): ScaleLinear<number> {
  return ctx.yScales[axisId(yAxisId)] ?? ctx.yScale
}

/**
 * Y-scale at the end of the y-domain tween (the target domain), for series
 * that animate toward their final pixels rather than the mid-tween scale.
 */
export function settledYScaleFor(
  ctx: Pick<ChartCtx, "yScales" | "yScale" | "yDomainTargetByAxis" | "innerHeight">,
  yAxisId?: string | number
): ScaleLinear<number> {
  const live = yScaleFor(ctx, yAxisId)
  const id = axisId(yAxisId)
  const domain = ctx.yDomainTargetByAxis?.[id] ?? ctx.yDomainTargetByAxis?.[DEFAULT_Y_AXIS_ID]
  const min = domain?.[0]
  const max = domain?.[1]
  if (min == null || max == null) return live
  return scaleLinear({ range: [ctx.innerHeight, 0], domain: [min, max] })
}
