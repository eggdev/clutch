import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import { reducedMotion } from "@/lib/motion"
import { type AnyH, type ChartCtx, chartCssVars } from "./chart-context"
import { ChartMessage } from "./chart-message"
import { animate } from "./chart-motion"
import { LINE_LOADING_PULSE_EASE, LOADING_LABEL_EXIT_S } from "./line-loading-timing"
import { scaleLinear } from "./visx-scale"
import { areaClosedAttrs, areaClosedD, type CurveFactory, linePathAttrs, linePathD } from "./visx-shapes"
import { attrsOf } from "./chart-motion"

/**
 * Shared "sweep" loading visuals. A soft diagonal shimmer band travels across a
 * self-contained skeleton silhouette on a loop, painted via an SVG mask. The
 * silhouette re-randomizes between passes (held steady during a pass, re-rolled
 * once the band clears the right edge) so it reads as live and still loading.
 * Used as the `loadingStyle="sweep"` alternative to the traveling pulse on
 * `Line` and `Area`, and as the skeleton for `BarChart status="loading"`.
 */

/** One shimmer sweep, in seconds. */
const DEFAULT_SWEEP_DURATION_S = 2
/** Sweep travel in objectBoundingBox space: off the left edge to off the right. */
const SWEEP_START_X = -1
const SWEEP_END_X = 2
/** Diagonal tilt of the shimmer band, in degrees. */
const SWEEP_ANGLE_DEG = 25
const HEIGHT_MIN_PCT = 20
const HEIGHT_MAX_PCT = 80
const DEFAULT_POINT_COUNT = 14
const DEFAULT_BAR_COUNT = 12
const DEFAULT_FILL = "var(--foreground)"
const DEFAULT_BAR_FILL_OPACITY = 0.45
const LINE_STROKE_OPACITY = 0.55
const AREA_FILL_TOP_OPACITY = 0.18
const AREA_FILL_BOTTOM_OPACITY = 0.02
/** Bar width as a fraction of its band (the rest is the inter-bar gap). */
const DEFAULT_BAR_FRACTION = 0.7

/** Cheap deterministic hash to a fractional part in [0, 1). */
function hashFract(n: number): number {
  const x = Math.sin(n) * 43_758.5453
  return x - Math.floor(x)
}

/** Deterministic heights (percentages of the available height) for a seed. */
export function getSkeletonHeights(count: number, seed = 0, min = HEIGHT_MIN_PCT, max = HEIGHT_MAX_PCT): number[] {
  const range = max - min
  return Array.from({ length: count }, (_, i) => min + Math.floor(hashFract((i + 1) * 12.9898 + seed) * range))
}

/** Deterministic up/down (+-1) per bar for the "center" baseline. */
export function getSkeletonSigns(count: number, seed = 0): number[] {
  return Array.from({ length: count }, (_, i) => (hashFract((i + 1) * 78.233 + seed) < 0.5 ? -1 : 1))
}

/** Bell-curve opacity stops (sin squared) for the shimmer band's soft edges. */
function generateEasedGradientStops(steps = 17, minOpacity = 0.05, maxOpacity = 0.9) {
  return Array.from({ length: steps }, (_, i) => {
    const t = i / (steps - 1)
    const eased = Math.sin(t * Math.PI) ** 2
    const opacity = minOpacity + eased * (maxOpacity - minOpacity)
    return { offset: `${(t * 100).toFixed(0)}%`, opacity: Number(opacity.toFixed(3)) }
  })
}

/**
 * The band's rect: `x` from -1 to 2 (linear, forever). `notify` makes it send
 * `SweepPassComplete` as the band clears the right edge (the silhouette
 * re-rolls then).
 */
const SweepRectMount = Mount.makeStream(
  "ChartLoadingSweepRect",
  { args: { duration: Schema.Number, notify: Schema.Boolean } },
  (node: Element, { duration, notify }) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        let last = SWEEP_START_X
        const controls = animate(SWEEP_START_X, SWEEP_END_X, {
          duration,
          ease: "linear",
          repeat: Number.POSITIVE_INFINITY,
          repeatType: "loop",
          onUpdate: (x: number) => {
            node.setAttribute("x", String(x))
            if (notify && x >= 1 && last < 1) Queue.offerUnsafe(queue, ChartMessage.SweepPassComplete())
            last = x
          }
        } as never)
        yield* Effect.addFinalizer(() => Effect.sync(() => controls.stop()))
      })
    )
)

/**
 * Fades the swept silhouette out (exit) or in (enter), then hands off to the
 * chart (`LoadingPulseComplete`) so it can reveal the real series. Reduced
 * motion signals the handoff immediately.
 */
const SweepFadeMount = Mount.makeStream(
  "ChartLoadingSweepFade",
  { args: { mode: Schema.String, dataKey: Schema.String } },
  (node: Element, { mode, dataKey }) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        const done = () => {
          if (dataKey !== "") Queue.offerUnsafe(queue, ChartMessage.PulseCycle({ dataKey }))
          Queue.offerUnsafe(queue, ChartMessage.LoadingPulseComplete())
        }
        if (reducedMotion()) {
          done()
          return
        }
        const controls = animate(node, { opacity: mode === "exit" ? 0 : 1 }, {
          duration: LOADING_LABEL_EXIT_S,
          ease: [...LINE_LOADING_PULSE_EASE]
        } as never)
        let cancelled = false
        controls.finished.then(
          () => {
            if (!cancelled) done()
          },
          () => undefined
        )
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            cancelled = true
            controls.stop()
          })
        )
      })
    )
)

export interface LoadingSweepMaskOptions {
  /** `${chartId}-mask` is the mask id. */
  chartId: string
  width: number
  height: number
  durationSeconds: number
  /** Send `SweepPassComplete` when a pass ends. */
  notify: boolean
}

/** Shared mask defs: the eased gradient, the tilted pattern and the mask. */
export function loadingSweepMaskDefs(h: AnyH, options: LoadingSweepMaskOptions) {
  const { chartId, width, height, durationSeconds, notify } = options
  return [
    h.linearGradient
      .attrs({ id: `${chartId}-grad`, x1: "0", x2: "1", y1: "0", y2: "0" })
      .children(
        generateEasedGradientStops().map(({ offset, opacity }) =>
          h.stop.attrs({ offset, "stop-color": "white", "stop-opacity": String(opacity) })
        )
      ),
    h.pattern
      .attrs({
        height: "1",
        id: `${chartId}-pattern`,
        patternContentUnits: "objectBoundingBox",
        patternTransform: `rotate(${SWEEP_ANGLE_DEG})`,
        patternUnits: "objectBoundingBox",
        width: "3",
        x: "0",
        y: "0"
      })
      .children(
        h.rect
          .attrs({ fill: `url(#${chartId}-grad)`, height: "1", width: "1", x: String(SWEEP_START_X), y: "0" })
          .onMount(SweepRectMount({ duration: durationSeconds, notify }).pipe(Mount.map((m) => m as never)))
      ),
    h.mask
      .attrs({ id: `${chartId}-mask`, maskUnits: "userSpaceOnUse" })
      .children(h.rect.attrs({ fill: `url(#${chartId}-pattern)`, height: String(height), width: String(width) }))
  ]
}

export interface LineLoadingSweepOptions {
  /** Curve factory from the host `Line` / `Area`, so the silhouette matches the chart's interpolation. */
  curve: CurveFactory
  /** Fill the silhouette as an area (for `Area`); otherwise stroke only. */
  withArea?: boolean
  /** `"loop"` (steady), `"exit"` (loading -> ready) or `"enter"` (ready -> loading). Default: `"loop"`. */
  mode?: "loop" | "exit" | "enter"
  stroke?: string
  strokeOpacity?: number
  strokeWidth?: number
  pointCount?: number
  durationSeconds?: number
  /** Unique id suffix. */
  id: string
  /** Report finished transitions as `PulseCycle` (the series' `onLoadingPulseCycleComplete`). */
  dataKey?: string | undefined
  yAxisId?: string | number | undefined
}

/**
 * A placeholder line/area silhouette (its own, not the chart's skeleton) with
 * the shimmer sweeping across it; it re-randomizes between passes (the chart's
 * `sweepTick`). Reads inner dimensions from the chart.
 */
export function LineLoadingSweep(h: AnyH, ctx: ChartCtx, options: LineLoadingSweepOptions) {
  const {
    curve,
    withArea = false,
    mode = "loop",
    stroke = chartCssVars.foreground,
    strokeOpacity = LINE_STROKE_OPACITY,
    strokeWidth = 2,
    pointCount = DEFAULT_POINT_COUNT,
    durationSeconds = DEFAULT_SWEEP_DURATION_S,
    id,
    dataKey = ""
  } = options
  const { innerWidth, innerHeight } = ctx
  const chartId = `line-sweep-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`
  const isLoop = mode === "loop"
  const heights = getSkeletonHeights(pointCount, ctx.sweepTick)
  if (innerWidth <= 0 || innerHeight <= 0 || heights.length < 2) return null

  const xScale = scaleLinear({ domain: [0, heights.length - 1], range: [0, innerWidth] })
  const yScale = scaleLinear({ domain: [0, 100], range: [innerHeight, 0] })
  const points = heights.map((value, index) => ({ index, value }))
  const getX = (d: { index: number }) => xScale(d.index) ?? 0
  const getY = (d: { value: number }) => yScale(d.value) ?? 0

  const silhouette = [
    withArea
      ? h.path.attrs({
          ...areaClosedAttrs(areaClosedD({ data: points, curve, x: getX, y: getY, yScale })),
          fill: `url(#${chartId}-area)`
        })
      : null,
    h.path.attrs(
      attrsOf({
        ...linePathAttrs(linePathD({ data: points, curve, x: getX, y: getY }), undefined, "none"),
        stroke,
        "stroke-opacity": strokeOpacity,
        "stroke-width": strokeWidth
      })
    )
  ]

  const areaGradient = withArea
    ? h.linearGradient
        .attrs({ id: `${chartId}-area`, x1: "0", x2: "0", y1: "0", y2: "1" })
        .children(
          h.stop.attrs({ offset: "0%", "stop-color": stroke, "stop-opacity": String(AREA_FILL_TOP_OPACITY) }),
          h.stop.attrs({ offset: "100%", "stop-color": stroke, "stop-opacity": String(AREA_FILL_BOTTOM_OPACITY) })
        )
    : null

  if (reducedMotion()) {
    return [
      areaGradient ? h.defs.children(areaGradient) : null,
      isLoop ? silhouette : h.g.onMount(SweepFadeMount({ mode, dataKey }).pipe(Mount.map((m) => m as never))).children(silhouette)
    ]
  }

  const maskUrl = `url(#${chartId}-mask)`
  const defs = h.defs.children(
    areaGradient,
    loadingSweepMaskDefs(h, { chartId, durationSeconds, height: innerHeight, notify: isLoop, width: innerWidth })
  )
  if (isLoop) return [defs, h.g.attr("mask", maskUrl).children(silhouette)]
  return [
    defs,
    h.g
      .attr("mask", maskUrl)
      .attr("style", `opacity:${mode === "exit" ? 1 : 0}`)
      .key(`sweep-fade-${mode}`)
      .onMount(SweepFadeMount({ mode, dataKey }).pipe(Mount.map((m) => m as never)))
      .children(silhouette)
  ]
}

// Bar loading skeleton (seeded bars under the sweep, inner coords)

export interface BarLoadingSkeletonOptions {
  innerWidth: number
  innerHeight: number
  /** Re-randomizes the bars when it changes (the owner's `sweepTick`). */
  tick: number
  barCount?: number
  fill?: string
  fillOpacity?: number
  baseline?: "bottom" | "center"
  barFraction?: number
  durationSeconds?: number
  id: string
}

/**
 * Skeleton bars masked by the shimmer sweep, in the chart's inner coordinate
 * space. A chart that uses it maps `SweepPassComplete` to its `tick`.
 */
export function BarLoadingSkeleton(h: AnyH, options: BarLoadingSkeletonOptions) {
  const {
    innerWidth,
    innerHeight,
    tick,
    barCount = DEFAULT_BAR_COUNT,
    fill = DEFAULT_FILL,
    fillOpacity = DEFAULT_BAR_FILL_OPACITY,
    baseline = "bottom",
    barFraction = DEFAULT_BAR_FRACTION,
    durationSeconds = DEFAULT_SWEEP_DURATION_S,
    id
  } = options
  if (innerWidth <= 0 || innerHeight <= 0) return null
  const chartId = `bar-sweep-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`
  const heights = getSkeletonHeights(barCount, tick)
  const signs = getSkeletonSigns(barCount, tick)
  const bandWidth = innerWidth / heights.length
  const barW = bandWidth * barFraction
  const cornerRadius = Math.min(barW / 2, 8)
  const xOffset = (bandWidth * (1 - barFraction)) / 2
  const isCenter = baseline === "center"
  const baselineY = isCenter ? innerHeight / 2 : innerHeight
  const halfBarH = isCenter ? innerHeight / 2 : innerHeight
  const bars = heights.map((value, i) => {
    const sign = isCenter ? (signs[i] ?? 1) : 1
    const barH = Math.max(1, halfBarH * (value / 100))
    const x = i * bandWidth + xOffset
    const y = sign === 1 ? baselineY - barH : baselineY
    return h.rect
      .attrs({
        fill,
        "fill-opacity": String(fillOpacity),
        height: String(barH),
        rx: String(cornerRadius),
        width: String(barW),
        x: String(x),
        y: String(y)
      })
      .key(`${x.toFixed(2)}-${value}`)
  })
  if (reducedMotion()) return bars
  return [
    h.defs.children(loadingSweepMaskDefs(h, { chartId, durationSeconds, height: innerHeight, notify: true, width: innerWidth })),
    h.g.attr("mask", `url(#${chartId}-mask)`).children(bars)
  ]
}
