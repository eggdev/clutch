import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { motionEl, type Transition } from "@/lib/motion"
import { chartCssVars, type AnyH, type ChartChild, type ChartCtx, yScaleFor } from "./chart-context"
import { keyed } from "./chart-keys"
import { animate, attrsOf, reducedMotion } from "./chart-motion"
import { type FadeEdges, type FadeSides, resolveFadeSides } from "./fade-edges"
import { LINE_LOADING_PULSE_EASE } from "./line-loading-timing"
import { computeTrendSegment, interpolateTrendSegment, type TrendPoint, type TrendSegment } from "./trend-line-utils"

export type TrendLineStrokeStyle = "solid" | "gradient" | "dashed"

export interface TrendLineProps {
  /** Series key to fit (linear least-squares). */
  dataKey: string
  /** Stroke color. Default: var(--chart-line-primary, var(--chart-1)) */
  stroke?: string
  /** Stroke width. Default: 2 */
  strokeWidth?: number
  /** Solid, dashed, or path-aligned gradient stroke. Default: dashed */
  strokeStyle?: TrendLineStrokeStyle
  /** Dash pattern when `strokeStyle` is `"dashed"`. Default: "6,4" */
  strokeDasharray?: string
  /** Gradient start color when `strokeStyle` is gradient. Default: `stroke` */
  gradientStart?: string
  /** Gradient end color when `strokeStyle` is gradient. Default: var(--chart-5) */
  gradientEnd?: string
  /** Fade the line ends to transparent. Default: false */
  fadeEdges?: FadeEdges
  /** Fade zone as % of line length per faded end. Default: 15 */
  fadeEdgesLength?: number
  /** Line opacity. Default: 1 */
  opacity?: number
  /** Y-scale group id. Default: `"left"`. */
  yAxisId?: string
  /** Fade in on reveal and tween on data change. Default: true */
  animate?: boolean
  className?: string
}

const ENTER_FADE_MS = 420

const clampFadeLength = (length: number): number => Math.min(50, Math.max(0, length))

const isVisiblePhase = (phase: string): boolean =>
  phase === "revealing" || phase === "ready" || phase === "exitingReady"

const segmentSignature = (segment: TrendSegment | null): string =>
  segment ? `${segment.x1}|${segment.y1}|${segment.x2}|${segment.y2}` : ""

// -----------------------------------------------------------------------------
// Pixels on screen: a mount on the `<line>` tweens them
// -----------------------------------------------------------------------------

/** Live target pixels per trend line, keyed by `${ctx.id}:trend:${index}`. */
const latestPixels = new Map<string, TrendSegment | null>()

/**
 * Writes the endpoints to everything that follows them: the line, the
 * gradient vector, the fade mask's gradient and its user-space region
 * (`data-trend-role`). The view emits none of these attributes, the renderer
 * would overwrite the tween.
 */
const writePixels = (root: Element, pixels: TrendSegment, pad: number) => {
  const vector = (el: Element) => {
    el.setAttribute("x1", String(pixels.x1))
    el.setAttribute("x2", String(pixels.x2))
    el.setAttribute("y1", String(pixels.y1))
    el.setAttribute("y2", String(pixels.y2))
  }
  const region = (el: Element) => {
    el.setAttribute("x", String(Math.min(pixels.x1, pixels.x2) - pad))
    el.setAttribute("y", String(Math.min(pixels.y1, pixels.y2) - pad))
    el.setAttribute("width", String(Math.abs(pixels.x2 - pixels.x1) + pad * 2))
    el.setAttribute("height", String(Math.abs(pixels.y2 - pixels.y1) + pad * 2))
  }
  for (const el of root.querySelectorAll("[data-trend-role]")) {
    switch (el.getAttribute("data-trend-role")) {
      case "line":
      case "gradient":
      case "mask-gradient":
        vector(el)
        break
      case "mask":
      case "mask-rect":
        region(el)
        break
    }
  }
}

/**
 * `useAnimatedTrendPixels`: tweens the endpoints when the fitted segment
 * changes. The target is read live each frame so a concurrent y-domain tween
 * (new scale per frame) does not stop it.
 */
const TrendMount = Mount.make(
  "ChartTrendLine",
  {
    args: {
      id: Schema.String,
      /** Signature of the fitted segment. */
      sig: Schema.String,
      pad: Schema.Number,
      animate: Schema.Boolean,
      ms: Schema.Number
    }
  },
  (node: Element, args, changes) =>
    Effect.gen(function*() {
      const root = node.parentElement ?? node
      let displayed: TrendSegment | null = latestPixels.get(args.id) ?? null
      let animating = false
      let controls: { stop(): void } | undefined
      let prevSig = args.sig
      let prevMs = args.ms
      let prevAnimate = args.animate
      const stop = () => {
        controls?.stop()
        controls = undefined
        animating = false
      }
      const apply = (pixels: TrendSegment | null | undefined, pad: number) => {
        if (pixels) writePixels(root, pixels, pad)
      }

      const run = (a: typeof args) => {
        const target = latestPixels.get(a.id) ?? null
        const effectRuns = a.sig !== prevSig || a.ms !== prevMs || a.animate !== prevAnimate
        if (effectRuns) {
          const dataChanged = prevSig !== a.sig
          prevSig = a.sig
          prevMs = a.ms
          prevAnimate = a.animate
          stop()
          const from = displayed
          if (!(a.animate && dataChanged && from && target)) {
            displayed = target
            apply(target, a.pad)
            return
          }
          animating = true
          const renderFrame = (progress: number) => {
            const to = latestPixels.get(a.id) ?? null
            if (!to) return
            const next = interpolateTrendSegment(from, to, progress)
            displayed = next
            apply(next, a.pad)
          }
          renderFrame(0)
          controls = animate(0, 1, {
            duration: a.ms / 1000,
            ease: [...LINE_LOADING_PULSE_EASE],
            onUpdate: renderFrame,
            onComplete: () => {
              animating = false
              displayed = latestPixels.get(a.id) ?? null
              apply(displayed, a.pad)
            }
          } as never)
          return
        }
        if (!animating) {
          displayed = target
          apply(target, a.pad)
        }
      }

      yield* Effect.addFinalizer(() => Effect.sync(stop))
      apply(displayed, args.pad)
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => run(next)))
      return Component.noop
    }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// The child
// -----------------------------------------------------------------------------

/** Data-space segment to plot pixels. Horizontal bars swap the axes. */
function projectTrendSegment(
  segment: TrendSegment,
  mapAlong: (x: number) => number,
  valueScale: (value: number) => number | undefined,
  swapAxes: boolean
): TrendSegment {
  const along1 = mapAlong(segment.x1)
  const along2 = mapAlong(segment.x2)
  const value1 = valueScale(segment.y1) ?? 0
  const value2 = valueScale(segment.y2) ?? 0
  return swapAxes
    ? { x1: value1, y1: along1, x2: value2, y2: along2 }
    : { x1: along1, y1: value1, x2: along2, y2: value2 }
}

/**
 * Luminance mask fading the line ends along its own direction, so the fade
 * composes with gradient and dashed strokes. Geometry comes from the mount.
 */
function trendLineFadeMask(h: AnyH, options: { fadeLength: number; id: string; sides: FadeSides }) {
  const { fadeLength, id, sides } = options
  const gradientId = `${id}-gradient`
  const stop = (offset: string, opacity: number) =>
    h.stop.attr("offset", offset).style({ stopColor: "white", stopOpacity: String(opacity) })
  return [
    h.linearGradient
      .attrs({ "data-trend-role": "mask-gradient", gradientUnits: "userSpaceOnUse", id: gradientId })
      .children(
        stop("0%", sides.left ? 0 : 1),
        stop(`${sides.left ? fadeLength : 0}%`, 1),
        stop(`${sides.right ? 100 - fadeLength : 100}%`, 1),
        stop("100%", sides.right ? 0 : 1)
      ),
    // userSpaceOnUse: a horizontal line has a zero-height bbox.
    h.mask.attrs({ "data-trend-role": "mask", id, maskUnits: "userSpaceOnUse" }).children(
      h.rect.attrs({ "data-trend-role": "mask-rect", fill: `url(#${gradientId})` })
    )
  ]
}

/**
 * A least-squares trend line over a series. Fades in on reveal and tweens its
 * endpoints on a data change. On a time scale the regression runs over the
 * timestamps; in a `BarChart` (band scale) over the category index, with the
 * line drawn between the first and last band centers (the value axis swaps
 * for horizontal bars) and faded in once the bars have landed.
 */
export function TrendLine(props: TrendLineProps): ChartChild {
  const {
    dataKey,
    stroke = chartCssVars.linePrimary,
    strokeWidth = 2,
    strokeStyle = "dashed",
    strokeDasharray = "6,4",
    gradientStart,
    gradientEnd = "var(--chart-5)",
    fadeEdges = false,
    fadeEdgesLength = 15,
    opacity = 1,
    yAxisId,
    animate: animateProp = true,
    className
  } = props
  return {
    kind: "TrendLine",
    layer: "pre",
    render: (h, ctx: ChartCtx, index) => {
      const { data, xScale, xAccessor, chartPhase, enterTransition, yDomainTweenDuration, isLoaded } = ctx
      const bar = ctx.bar
      const valueScale = yScaleFor(ctx, yAxisId)
      const uniqueId = `${ctx.id}-${index}`.replace(/:/g, "")
      const gradientId = `chart-trend-line-gradient-${uniqueId}`
      const maskId = `chart-trend-line-fade-${uniqueId}`
      const id = `${ctx.id}:trend:${index}`

      // BarChart exposes a band scale; regression x is the category index there.
      const isBar = bar != null
      const isHorizontal = isBar && bar.orientation === "horizontal"
      const points: TrendPoint[] = data.map((d, i) => {
        const value = d[dataKey]
        return { x: isBar ? i : xAccessor(d).getTime(), y: typeof value === "number" ? value : Number.NaN }
      })
      const segment = computeTrendSegment(points)
      let mapAlong: (x: number) => number
      if (bar) {
        // Bands are evenly spaced, so centers are linear in the index.
        const bandCenter = (d: Record<string, unknown> | undefined) =>
          (d ? (bar.barScale(bar.barXAccessor(d)) ?? 0) : 0) + bar.bandWidth / 2
        const firstCenter = bandCenter(data[0])
        const lastCenter = bandCenter(data.at(-1))
        const span = Math.max(1, data.length - 1)
        mapAlong = (x) => firstCenter + ((lastCenter - firstCenter) * x) / span
      } else {
        mapAlong = (x) => (xScale as (d: Date) => number | undefined)(new Date(x)) ?? 0
      }
      const target = segment ? projectTrendSegment(segment, mapAlong, valueScale as never, isHorizontal) : null
      latestPixels.set(id, target)
      if (!target) return []

      // Bars grow in first; the trend line fades in once they've landed.
      const visible = isVisiblePhase(chartPhase) && (!isBar || isLoaded || !animateProp)
      const skipMotion = !animateProp || reducedMotion()
      const fadeTransition: Transition = skipMotion
        ? { duration: 0 }
        : enterTransition && typeof enterTransition === "object"
        ? enterTransition
        : { duration: ENTER_FADE_MS / 1000, ease: "easeOut" }

      const fadeSides = resolveFadeSides(fadeEdges)
      const fadeLength = clampFadeLength(fadeEdgesLength)
      const isGradient = strokeStyle === "gradient"
      const pad = strokeWidth + 2

      const mount = TrendMount({
        id,
        sig: segmentSignature(segment),
        pad,
        animate: animateProp && chartPhase === "ready" && !reducedMotion() && yDomainTweenDuration > 0,
        ms: yDomainTweenDuration
      }).pipe(Mount.map((m) => m as never))

      const group = motionEl(
        h.g.attrs({
          "aria-hidden": "true",
          class: className ?? "chart-trend-line",
          opacity: skipMotion ? String(visible ? opacity : 0) : "0"
        }),
        {
          initial: skipMotion ? false : { opacity: 0 },
          animate: { opacity: visible ? opacity : 0 },
          transition: fadeTransition
        }
      )

      return keyed(
        `trend-${index}`,
        group.children(
          isGradient || fadeSides.any
            ? h.defs.children(
                isGradient
                  ? h.linearGradient
                      .attrs({ "data-trend-role": "gradient", gradientUnits: "userSpaceOnUse", id: gradientId })
                      .children(
                        h.stop.attrs({ offset: "0%", "stop-color": gradientStart ?? stroke }),
                        h.stop.attrs({ offset: "100%", "stop-color": gradientEnd })
                      )
                  : null,
                fadeSides.any ? trendLineFadeMask(h, { fadeLength, id: maskId, sides: fadeSides }) : null
              )
            : null,
          h.line
            .attrs(
              attrsOf({
                "data-trend-role": "line",
                fill: "none",
                mask: fadeSides.any ? `url(#${maskId})` : undefined,
                stroke: isGradient ? `url(#${gradientId})` : stroke,
                "stroke-dasharray": strokeStyle === "dashed" ? strokeDasharray : undefined,
                "stroke-linecap": "round",
                "stroke-width": strokeWidth
              })
            )
            .onMount(mount)
        )
      )
    }
  }
}

export default TrendLine
