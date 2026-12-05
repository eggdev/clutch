/**
 * `useAnimatedSeriesPath`: when a series' data (or x-domain) changes in the
 * resting "ready" phase the path morphs to the new shape instead of jumping.
 *
 * The React hook keeps the displayed points in state and re-renders every
 * frame. Here a mount owns the `<path>`'s `d` attribute: the view emits no `d`
 * on the element (the renderer would overwrite the animated value), it passes
 * the target `d` and the change signatures as mount args, and fills a
 * module-level store with the live inputs (scales, data, curve) the way the
 * hook's `latestRef` does, because the tween reads them frame by frame while
 * the y-domain tween rebuilds the scales.
 *
 * `animatedSeriesPath(h, ctx, ...)` returns the `<path>` builder with that
 * mount attached, to be given its paint attributes by the caller.
 */
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { AnyH, ChartCtx } from "./chart-context"
import { settledYScaleFor, yScaleFor } from "./chart-context"
import { animate, reducedMotion } from "./chart-motion"
import { LINE_LOADING_PULSE_EASE } from "./line-loading-timing"
import {
  computeSeriesPathPoints,
  flattenSeriesPath,
  interpolateSeriesPathPoints,
  morphSeriesPolylines,
  type SeriesPathPoint,
  seriesDataSignature,
  seriesPathFromPoints,
  seriesPathTransitionSignature
} from "./series-path-utils"
import { type CurveFactory as VisxCurve, curveLinear as visxCurveLinear } from "./visx-shapes"

type CurveFactory = Parameters<typeof seriesPathFromPoints>[1]
const curveLinear = visxCurveLinear as CurveFactory

interface Latest {
  renderData: Record<string, unknown>[]
  xAccessor: (datum: Record<string, unknown>) => Date
  xScale: (value: Date) => number | undefined
  yScale: (value: number) => number | undefined
  settledYScale: (value: number) => number | undefined
  dataKey: string
  curve: CurveFactory
}

/** Live inputs per animated path, keyed by `${ctx.id}:${dataKey}:${slot}`. */
const latestByPath = new Map<string, Latest>()

interface Displayed {
  points: SeriesPathPoint[]
  polyline: boolean
}

const PATH_START_X_RE = /^M\s*(-?[\d.]+(?:e[-+]?\d+)?)/i

/**
 * Close a series path into the region between the line and a horizontal edge:
 * from the last point to `edgeY`, across to the first point's x, back to the
 * start. An empty path stays empty.
 */
export function closeSeriesRegion(pathD: string, edgeY: number): string {
  const match = PATH_START_X_RE.exec(pathD)
  return match ? `${pathD}V${edgeY}H${match[1]}Z` : ""
}

const SeriesPathMount = Mount.make(
  "ChartSeriesPath",
  {
    args: {
      id: Schema.String,
      /** Transition signature: data, width and x-domain. */
      sig: Schema.String,
      /** Data-only signature. */
      dataSig: Schema.String,
      /** The y-domain the scale settles on. */
      settledKey: Schema.String,
      /** The target path, for the resting state. */
      d: Schema.String,
      animate: Schema.Boolean,
      ms: Schema.Number,
      /** Fraction of the path length the solid head of a dash tail covers; -1 for a plain stroke. */
      dashFrac: Schema.Number,
      /** Close the path into a region down or up to this y (`LineBackdrop`); -1 for an open path. */
      closeY: Schema.Number
    }
  },
  (node: SVGPathElement, args, changes) =>
    Effect.gen(function*() {
      let cur = args
      let displayed: Displayed | null = null
      let animating = false
      let controls: { stop(): void } | undefined
      let prevSig = args.sig
      let prevDataSig = args.dataSig
      let prevSettledKey = args.settledKey
      let prevAnimate = args.animate
      let prevMs = args.ms

      const write = (open: string) => {
        const d = cur.closeY >= 0 ? closeSeriesRegion(open, cur.closeY) : open
        node.setAttribute("d", d)
        if (cur.dashFrac >= 0 && d) {
          const length = node.getTotalLength()
          const head = cur.dashFrac * length
          node.setAttribute("stroke-dasharray", `${head} ${Math.max(1, length - head)}`)
        }
      }
      const targetPoints = (latest: Latest, settled = false) =>
        computeSeriesPathPoints(
          latest.renderData,
          latest.xAccessor,
          latest.xScale,
          settled ? latest.settledYScale : latest.yScale,
          latest.dataKey
        )
      const stop = () => {
        controls?.stop()
        controls = undefined
        animating = false
      }

      const run = (a: typeof args) => {
        cur = a
        const latest = latestByPath.get(a.id)
        if (!latest) {
          write(a.d)
          return
        }
        const effectRuns =
          a.sig !== prevSig || a.dataSig !== prevDataSig || a.animate !== prevAnimate || a.ms !== prevMs
        if (effectRuns) {
          const dataChanged = prevDataSig !== a.dataSig
          const yDomainChanged = prevSettledKey !== a.settledKey
          prevDataSig = a.dataSig
          prevSettledKey = a.settledKey
          prevAnimate = a.animate
          prevMs = a.ms
          stop()
          if (!a.animate) {
            displayed = { points: targetPoints(latest), polyline: false }
            prevSig = a.sig
            write(a.d)
            return
          }
          if (a.sig !== prevSig) {
            prevSig = a.sig
            const from: Displayed = displayed ?? { points: targetPoints(latest), polyline: false }
            if (from.points.length === 0) {
              displayed = { points: targetPoints(latest), polyline: false }
              write(a.d)
              return
            }
            animating = true
            // New or removed points: morph vertically on a shared x grid so
            // the line rises and falls into shape. The same data on a moved
            // x-domain (brush pan / resize): slide the points by key.
            const morph = dataChanged || from.polyline
            const fromPolyline = from.polyline ? from.points : flattenSeriesPath(from.points, latest.curve)
            // New data that also moves the y-domain: hold the line while the
            // grid tweens, then morph to its settled pixels.
            const hold = morph && dataChanged && yDomainChanged
            const renderFrame = (progress: number) => {
              const live = latestByPath.get(a.id) ?? latest
              const target = targetPoints(live, morph)
              const next: Displayed = morph
                ? {
                    points: morphSeriesPolylines(fromPolyline, flattenSeriesPath(target, live.curve), progress),
                    polyline: true
                  }
                : { points: interpolateSeriesPathPoints(from.points, target, progress), polyline: false }
              displayed = next
              write(seriesPathFromPoints(next.points, next.polyline ? curveLinear : live.curve))
            }
            renderFrame(0)
            controls = animate(0, 1, {
              delay: hold ? a.ms / 1000 : 0,
              duration: a.ms / 1000,
              ease: [...LINE_LOADING_PULSE_EASE],
              onUpdate: renderFrame,
              onComplete: () => {
                animating = false
                const live = latestByPath.get(a.id) ?? latest
                displayed = { points: targetPoints(live), polyline: false }
                write(seriesPathFromPoints(displayed.points, live.curve))
              }
            } as never)
            return
          }
        }
        if (!animating) {
          displayed = { points: targetPoints(latest), polyline: false }
          write(a.d)
        }
      }

      yield* Effect.addFinalizer(() => Effect.sync(stop))
      // First paint: the element has no `d` yet.
      displayed = latestByPath.get(args.id)
        ? { points: targetPoints(latestByPath.get(args.id)!), polyline: false }
        : null
      write(args.d)
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => run(next)))
      return Component.noop
    }).pipe(Effect.scoped)
)

export interface AnimatedSeriesPathOptions {
  dataKey: string
  yAxisId?: string | number | undefined
  curve: VisxCurve
  /** The series' `animate` prop. */
  enabled: boolean
  /** Distinguishes several animated paths of one series (`base`, `glow`, `dash-tail`). */
  slot: string
  /** Solid-head fraction of a dash tail, or omit. */
  dashFrac?: number | undefined
  /** Close the path into a region to this y edge (`LineBackdrop`); the mount then owns the closed `d`. Omit for a line. */
  closeY?: number | undefined
}

interface Memo {
  renderData: Record<string, unknown>[]
  xScale: unknown
  yScale: unknown
  curve: unknown
  innerWidth: number
  domainKey: string
  sig: string
  dataSig: string
  d: string
}
const memoByPath = new Map<string, Memo>()

/**
 * The `<path>` of a series that morphs on data changes in the ready phase.
 * `pathD` is the target path (empty without points); `path` the builder with
 * the mount attached, which owns `d`.
 */
export function animatedSeriesPath(h: AnyH, ctx: ChartCtx, options: AnimatedSeriesPathOptions) {
  const { dataKey, yAxisId, enabled, slot, dashFrac = -1 } = options
  const curve = options.curve as CurveFactory
  const { renderData, xAccessor, xScale, innerWidth, chartPhase, yDomainTweenDuration } = ctx
  const yScale = yScaleFor(ctx, yAxisId)
  const settledYScale = settledYScaleFor(ctx, yAxisId)
  const id = `${ctx.id}:${dataKey}:${slot}`
  latestByPath.set(id, {
    renderData,
    xAccessor,
    xScale: xScale as never,
    yScale: yScale as never,
    settledYScale: settledYScale as never,
    dataKey,
    curve
  })

  const domain = (xScale as unknown as { domain?: () => [Date, Date] }).domain?.() ?? [new Date(0), new Date(0)]
  const domainKey = `${domain[0]?.getTime?.() ?? 0}:${domain[1]?.getTime?.() ?? 0}`
  const memo = memoByPath.get(id)
  let sig: string
  let dataSig: string
  let d: string
  if (
    memo &&
    memo.renderData === renderData &&
    memo.xScale === xScale &&
    memo.yScale === yScale &&
    memo.curve === curve &&
    memo.innerWidth === innerWidth &&
    memo.domainKey === domainKey
  ) {
    ;({ sig, dataSig, d } = memo)
  } else {
    sig = seriesPathTransitionSignature({
      renderData,
      xAccessor,
      dataKey,
      innerWidth,
      xDomainMin: domain[0]?.getTime?.() ?? 0,
      xDomainMax: domain[1]?.getTime?.() ?? 0
    })
    dataSig = seriesDataSignature(renderData, xAccessor, dataKey)
    d = seriesPathFromPoints(computeSeriesPathPoints(renderData, xAccessor, xScale as never, yScale as never, dataKey), curve)
    memoByPath.set(id, { renderData, xScale, yScale, curve, innerWidth, domainKey, sig, dataSig, d })
  }

  const settledDomain = (settledYScale as { domain?: () => number[] }).domain?.().join(",") ?? ""
  const animateNow =
    enabled && !reducedMotion() && chartPhase === "ready" && yDomainTweenDuration > 0 && renderData.length > 0

  const path = h.path.onMount(
    SeriesPathMount({
      id,
      sig,
      dataSig,
      settledKey: settledDomain,
      d,
      animate: animateNow,
      ms: yDomainTweenDuration,
      dashFrac,
      closeY: options.closeY ?? -1
    }).pipe(Mount.map((m) => m as never))
  )
  return { pathD: d, path }
}
