import type { Feature, FeatureCollection, GeoJSON, Geometry } from "geojson"
import type { Transition } from "@/lib/motion"
import type { AnyH, Margin } from "../chart-context"
import { CHART_SCALE_VARS, chartScaleCssVars } from "../chart-scale"

export type { Margin } from "../chart-context"

/** A 2D affine transform (visx `TransformMatrix`). */
export interface TransformMatrix {
  scaleX: number
  scaleY: number
  translateX: number
  translateY: number
  skewX: number
  skewY: number
}

/** What the chart's zoom (`@visx/zoom`) shares with its children. */
export interface ChoroplethZoomState {
  transformMatrix: TransformMatrix
  isDragging: boolean
}

export interface ChoroplethFeatureProperties {
  name?: string
  id?: string | number
  [key: string]: unknown
}

export type ChoroplethFeature = Feature<Geometry, ChoroplethFeatureProperties>

export interface ChoroplethTooltipData {
  featureIndex: number
  x: number
  y: number
  feature: ChoroplethFeature
}

/** The messages a child sends to the chart. */
export interface ChoroplethMsg {
  FeatureEntered: (payload: { index: number; x: number; y: number }) => unknown
  FeatureLeft: () => unknown
  /** A feature layer's enter progress reached 1 (for `epoch`). */
  EnterCompleted: (payload: { epoch: number }) => unknown
}

/**
 * What a child receives when the chart renders it: the geo data and
 * projection (`useChoroplethStable`), the hover state
 * (`useChoroplethInteraction`) and the zoom (`useChoroplethZoom`).
 */
export interface ChoroplethCtx {
  /** Unique id of the chart, for DOM ids and keys. */
  id: string
  features: ChoroplethFeature[]
  featureCollection: FeatureCollection<Geometry, ChoroplethFeatureProperties>
  /** Precomputed SVG path strings: one per feature index. */
  featurePaths: readonly (string | null)[]
  pathGenerator: (feature: ChoroplethFeature) => string | undefined
  /** Raw path function for the graticule (accepts any geo object). */
  rawPathGenerator: (geo: GeoJSON) => string | null
  /** Projects geo coordinates to screen coordinates. */
  projectPoint: (coords: [number, number]) => [number, number] | null
  /** Identifies the projection (scale, translate, center) for caches. */
  projectionKey: string
  width: number
  height: number
  innerWidth: number
  innerHeight: number
  margin: Margin
  // Animation
  isLoaded: boolean
  animationDuration: number
  enterTransition: Transition | undefined
  revealEpoch: number
  /** The enter progress of this epoch's layer reached 1 (the layer swaps to the static one). */
  enterComplete: boolean
  // Interaction
  hoveredFeatureIndex: number | null
  /** What the pointer is over now. */
  tooltipData: ChoroplethTooltipData | null
  /** What the tooltip shows (after its hide delay). */
  tooltipDisplay: ChoroplethTooltipData | null
  /** What the tooltip showed last, so its exit keeps the content. */
  tooltipLast: ChoroplethTooltipData | null
  /** `null` unless `zoomEnabled`. */
  zoom: ChoroplethZoomState | null
  msg: ChoroplethMsg
}

/**
 * What a `ChoroplethChart` child is: `render` returns SVG content for the
 * plot (inside the zoom group), `overlay` returns HTML content over it.
 */
export interface ChoroplethChild {
  readonly kind: string
  readonly render?: ((h: AnyH, ctx: ChoroplethCtx, index: number) => unknown) | undefined
  readonly overlay?: ((h: AnyH, ctx: ChoroplethCtx) => unknown) | undefined
  /** Set by the tooltip child: the chart delays the tooltip data by this hide delay (ms). */
  readonly tooltip?: { readonly hideDelay: number } | undefined
}

// -----------------------------------------------------------------------------
// ChoroplethProvider, useChoropleth
// -----------------------------------------------------------------------------

/** Keys of `ChoroplethCtx` that belong to the interaction context (`useChoroplethInteraction`). */
type InteractionKeys =
  | "hoveredFeatureIndex"
  | "tooltipData"
  | "tooltipDisplay"
  | "tooltipLast"
  | "msg"

/**
 * `ChoroplethStableContextValue`: geo data, projection, size and animation
 * settings (everything but the hover state and the zoom).
 */
export type ChoroplethStableContextValue = Omit<ChoroplethCtx, InteractionKeys | "zoom" | "enterComplete">

/**
 * `ChoroplethInteractionContextValue`: the hover state. React hands out
 * `setHoveredFeatureIndex` and `setTooltipData`; Effect UI has no setters to
 * call, so `msg` holds the message constructors to put on a handler
 * (`.on("pointerenter", ctx.msg.FeatureEntered({ index, x, y }))`,
 * `.on("pointerleave", ctx.msg.FeatureLeft())`).
 */
export type ChoroplethInteractionContextValue = Pick<ChoroplethCtx, InteractionKeys>

/** `ChoroplethContextValue`: what `useChoropleth()` returns, the same object a child's `render(h, ctx)` receives. */
export type ChoroplethContextValue = ChoroplethCtx

/** `ChoroplethZoomContext`'s value: `zoom` is the matrix and drag flag, `null` unless `zoomEnabled`. */
export interface ChoroplethZoomContextValue {
  zoom: ChoroplethZoomState | null
}

// React shares the chart's state through context (`ChoroplethProvider` wraps
// the children, `useChoropleth()` reads it). Effect UI has no hooks, so the
// provider is module state that is set while a build callback runs, as
// `BarDepthProvider` and `StaticChartPreviewProvider` do. `ChoroplethChart`
// provides its ctx while it renders each child, so a custom child's `render`
// can call `useChoropleth()`; call `ChoroplethProvider(value, build)` yourself
// to render children outside a chart (a test, a custom layout). Call the hooks
// while the render callback runs, not later (a handler, a timer).
let current: ChoroplethCtx | null = null

/**
 * `ChoroplethProvider`: makes `value` the context for the hooks while `build()`
 * runs, then restores the previous one. Returns what `build` returns.
 */
export function ChoroplethProvider<T>(value: ChoroplethContextValue, build: () => T): T {
  const previous = current
  current = value
  try {
    return build()
  } finally {
    current = previous
  }
}

const requireContext = (hook: string): ChoroplethCtx => {
  if (current === null) throw new Error(`${hook} must be used within a ChoroplethProvider`)
  return current
}

/** `useChoroplethStable()`: geo data, projection, size and animation settings. */
export function useChoroplethStable(): ChoroplethStableContextValue {
  const c = requireContext("useChoroplethStable")
  return {
    id: c.id,
    features: c.features,
    featureCollection: c.featureCollection,
    featurePaths: c.featurePaths,
    pathGenerator: c.pathGenerator,
    rawPathGenerator: c.rawPathGenerator,
    projectPoint: c.projectPoint,
    projectionKey: c.projectionKey,
    width: c.width,
    height: c.height,
    innerWidth: c.innerWidth,
    innerHeight: c.innerHeight,
    margin: c.margin,
    isLoaded: c.isLoaded,
    animationDuration: c.animationDuration,
    enterTransition: c.enterTransition,
    revealEpoch: c.revealEpoch
  }
}

/** `useChoroplethInteraction()`: the hover state and the messages that change it. */
export function useChoroplethInteraction(): ChoroplethInteractionContextValue {
  const { hoveredFeatureIndex, tooltipData, tooltipDisplay, tooltipLast, msg } = requireContext(
    "useChoroplethInteraction"
  )
  return { hoveredFeatureIndex, tooltipData, tooltipDisplay, tooltipLast, msg }
}

/** `useChoropleth()`: the whole context, `{ ...stable, ...interaction }` plus `zoom`. */
export function useChoropleth(): ChoroplethContextValue {
  return requireContext("useChoropleth")
}

/** `useChoroplethZoom()`: `{ zoom }`, with `zoom` `null` unless the chart has `zoomEnabled`. */
export function useChoroplethZoom(): ChoroplethZoomContextValue {
  return { zoom: current ? current.zoom : null }
}

// CSS variables for choropleth theming
export const choroplethCssVars = {
  scale01: chartScaleCssVars.scale01,
  scale02: chartScaleCssVars.scale02,
  scale03: chartScaleCssVars.scale03,
  scale04: chartScaleCssVars.scale04,
  scale05: chartScaleCssVars.scale05,
  patternColor: chartScaleCssVars.patternColor,
  stroke: "var(--chart-grid, var(--border))",
  background: "var(--background)"
}

// Default colors array for cycling through features
export const defaultChoroplethColors: string[] = [...CHART_SCALE_VARS]
