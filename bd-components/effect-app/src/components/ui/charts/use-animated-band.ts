/**
 * `useAnimatedBand`: band counterpart of `useAnimatedSeriesPath` (see
 * `use-animated-series-path.ts`). Same trigger signatures, duration
 * (`yDomainTweenDuration`), easing and morph-vs-slide rule, so a band tweens
 * frame for frame with the `Line`s it is composed with.
 *
 * The React hook keeps the displayed segments in state and re-renders every
 * frame. Here a mount on the band's `<g>` owns every attribute that follows the
 * tween: the `d` of the area and edge paths (`data-band-role="area|upper|lower"`)
 * and the user-space y range of the gradient fill and the vertical fade mask
 * (`data-band-role="gradient|vfade"`). The view emits none of them. It passes
 * the target values and the change signatures as args, and fills a module-level
 * store with the live inputs (scales, data, curve) because the tween reads them
 * frame by frame while the y-domain tween rebuilds the scales.
 */
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import {
  type BandSegment,
  bandAreaPath,
  bandDataSignature,
  bandEdgePath,
  bandPixelExtent,
  computeBandSegments,
  flattenBandEdges,
  interpolateBandSegments,
  morphBandSegments
} from "./band-geometry"
import { animate } from "./chart-motion"
import { LINE_LOADING_PULSE_EASE } from "./line-loading-timing"
import type { CurveFactory } from "d3-shape"
import { curveLinear } from "./visx-shapes"

export interface LatestBandInputs {
  renderData: Record<string, unknown>[]
  xAccessor: (datum: Record<string, unknown>) => Date
  xScale: (value: Date) => number | undefined
  yScale: (value: number) => number | undefined
  upperKey: string
  lowerKey: string
  curve: CurveFactory
}

/** Live inputs per band, keyed by `${ctx.id}:band:${index}`. */
const latestByBand = new Map<string, LatestBandInputs>()

export const setLatestBand = (id: string, latest: LatestBandInputs) => {
  latestByBand.set(id, latest)
}

/** Band currently on screen. `polyline` frames render with `curveLinear`. */
interface DisplayedBand {
  segments: BandSegment[]
  polyline: boolean
}

export interface BandPaths {
  area: string
  upper: string
  lower: string
  extent: { top: number; bottom: number } | null
}

export const bandPathsOf = (segments: BandSegment[], curve: CurveFactory, polyline: boolean): BandPaths => {
  const pathCurve = polyline ? curveLinear : curve
  return {
    area: bandAreaPath(segments, pathCurve),
    upper: bandEdgePath(segments, "upper", pathCurve),
    lower: bandEdgePath(segments, "lower", pathCurve),
    extent: bandPixelExtent(segments)
  }
}

const segmentsFor = (inputs: LatestBandInputs): BandSegment[] =>
  computeBandSegments(
    inputs.renderData,
    inputs.xAccessor,
    inputs.xScale,
    inputs.yScale,
    inputs.upperKey,
    inputs.lowerKey
  )

const writeBand = (root: Element, paths: BandPaths) => {
  for (const el of root.querySelectorAll("[data-band-role]")) {
    switch (el.getAttribute("data-band-role")) {
      case "area":
        el.setAttribute("d", paths.area)
        break
      case "upper":
        el.setAttribute("d", paths.upper)
        break
      case "lower":
        el.setAttribute("d", paths.lower)
        break
      case "gradient":
      case "vfade":
        if (paths.extent) {
          el.setAttribute("y1", String(paths.extent.top))
          el.setAttribute("y2", String(paths.extent.bottom))
        }
        break
    }
  }
}

/** Signatures the hook derives from `renderData` and the x-scale. */
export const bandSignatures = (
  renderData: Record<string, unknown>[],
  xAccessor: (datum: Record<string, unknown>) => Date,
  xScale: unknown,
  innerWidth: number,
  upperKey: string,
  lowerKey: string
) => {
  const domain = (xScale as { domain?: () => [Date, Date] }).domain?.() ?? [new Date(0), new Date(0)]
  const dataSig = bandDataSignature(renderData, xAccessor, upperKey, lowerKey)
  return {
    dataSig,
    sig: `${innerWidth}|${domain[0]?.getTime?.() ?? 0}|${domain[1]?.getTime?.() ?? 0}|${dataSig}`
  }
}

export const BandMount = Mount.make(
  "ChartBand",
  {
    args: {
      id: Schema.String,
      /** Transition signature: width, x-domain and data. */
      sig: Schema.String,
      /** Data-only signature. */
      dataSig: Schema.String,
      /** The target paths (JSON of `BandPaths`), for the resting state. */
      target: Schema.String,
      /** The element structure (which gradients and edges exist); re-applies the values when it changes. */
      structure: Schema.String,
      animate: Schema.Boolean,
      ms: Schema.Number
    }
  },
  (node: Element, args, changes) =>
    Effect.gen(function*() {
      let displayed: DisplayedBand | null = null
      let animating = false
      let controls: { stop(): void } | undefined
      let prevSig = args.sig
      let prevDataSig = args.dataSig
      let prevAnimate = args.animate
      let prevMs = args.ms
      let prevStructure = args.structure

      const stop = () => {
        controls?.stop()
        controls = undefined
        animating = false
      }
      const writeTarget = (a: typeof args) => writeBand(node, JSON.parse(a.target) as BandPaths)

      const run = (a: typeof args) => {
        const latest = latestByBand.get(a.id)
        if (!latest) {
          writeTarget(a)
          return
        }
        const structureChanged = a.structure !== prevStructure
        prevStructure = a.structure
        const effectRuns = a.sig !== prevSig || a.dataSig !== prevDataSig || a.animate !== prevAnimate || a.ms !== prevMs
        if (effectRuns) {
          const dataChanged = prevDataSig !== a.dataSig
          prevDataSig = a.dataSig
          prevAnimate = a.animate
          prevMs = a.ms
          stop()
          if (!a.animate) {
            displayed = { segments: segmentsFor(latest), polyline: false }
            prevSig = a.sig
            writeTarget(a)
            return
          }
          if (a.sig !== prevSig) {
            prevSig = a.sig
            const from: DisplayedBand = displayed ?? { segments: segmentsFor(latest), polyline: false }
            if (from.segments.length === 0) {
              displayed = { segments: segmentsFor(latest), polyline: false }
              writeTarget(a)
              return
            }
            animating = true
            // New or removed rows: morph both edges vertically on a shared x
            // grid. The same data on a moved x-domain (brush pan / resize):
            // slide the points by key.
            const morph = dataChanged || from.polyline
            const fromPolylines = morph ? flattenBandEdges(from.segments, latest.curve, from.polyline) : null
            const renderFrame = (progress: number) => {
              const live = latestByBand.get(a.id) ?? latest
              const currentTarget = segmentsFor(live)
              const next: DisplayedBand = fromPolylines
                ? { segments: morphBandSegments(fromPolylines, currentTarget, live.curve, progress), polyline: true }
                : { segments: interpolateBandSegments(from.segments, currentTarget, progress), polyline: false }
              displayed = next
              writeBand(node, bandPathsOf(next.segments, live.curve, next.polyline))
            }
            renderFrame(0)
            controls = animate(0, 1, {
              duration: a.ms / 1000,
              ease: [...LINE_LOADING_PULSE_EASE],
              onUpdate: renderFrame,
              onComplete: () => {
                animating = false
                const live = latestByBand.get(a.id) ?? latest
                displayed = { segments: segmentsFor(live), polyline: false }
                writeBand(node, bandPathsOf(displayed.segments, live.curve, false))
              }
            } as never)
            return
          }
        }
        if (!animating) {
          displayed = { segments: segmentsFor(latest), polyline: false }
          writeTarget(a)
        } else if (structureChanged) {
          const live = latestByBand.get(a.id) ?? latest
          const shown = displayed
          if (shown) writeBand(node, bandPathsOf(shown.segments, live.curve, shown.polyline))
        }
      }

      yield* Effect.addFinalizer(() => Effect.sync(stop))
      // First paint: the elements have no `d` yet.
      const first = latestByBand.get(args.id)
      displayed = first ? { segments: segmentsFor(first), polyline: false } : null
      writeTarget(args)
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => run(next)))
      return Component.noop
    }).pipe(Effect.scoped)
)
