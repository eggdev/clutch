import { motionEl, type Transition } from "@/lib/motion"
import { chartCssVars, type AnyH, type ChartChild, type ChartCtx } from "./chart-context"
import { keyed } from "./chart-keys"
import { attrsOf, reducedMotion } from "./chart-motion"
import { animatedSeriesPath } from "./use-animated-series-path"
import { type CurveFactory, curveNatural } from "./visx-shapes"

/** Fade-in after the series reveal, matches `Background`. */
const BACKDROP_ENTER_FADE_MS = 420

/** A colour stop on the backdrop's radial gradient (`offset` 0-1, centre to rim). */
export interface LineBackdropStop {
  offset: number
  color: string
  /** Stop opacity (0-1). Default: 1 */
  opacity?: number
}

export interface LineBackdropProps {
  /** Series to follow: match the `dataKey` of the `Line` it sits behind. */
  dataKey: string
  /** Y-scale group id. Default: `"left"`. */
  yAxisId?: string | number
  /**
   * Which region to fill: between the line and the top of the plot
   * (`"above"`) or between the line and the bottom (`"below"`).
   * Default: `"above"`
   */
  side?: "above" | "below"
  /** Curve: keep it the same as the `Line`. Default: `curveNatural` */
  curve?: CurveFactory
  /** Follow the line's data / y-domain tweens. Default: true */
  animate?: boolean
  /**
   * Radial gradient stops, centre to rim. Default: `--chart-line-primary` at
   * 35% opacity fading to transparent.
   */
  stops?: LineBackdropStop[]
  /** Gradient centre as fractions of the plot. Default: `{ x: 0.5, y: 1 }` */
  center?: { x: number; y: number }
  /** Gradient radii as fractions of plot width / height. Default: `{ x: 0.75, y: 1 }` */
  radius?: { x: number; y: number }
  /** Overall opacity of the backdrop. Default: 1 */
  opacity?: number
  /**
   * Custom fill in plot coordinates (e.g. an `<image>` or your own gradient
   * `<rect>`), like the original's children: pass the built SVG content
   * (`LineBackdrop({ dataKey, children: h.rect.attrs({ ... }) })`), or a
   * function `(h, { width, height }) => content` when it depends on the plot
   * size. Replaces the radial gradient; still clipped to the region.
   */
  children?: ((h: AnyH, size: { width: number; height: number }) => unknown) | unknown
}

const DEFAULT_STOPS: LineBackdropStop[] = [
  { offset: 0, color: chartCssVars.linePrimary, opacity: 0.35 },
  { offset: 1, color: chartCssVars.linePrimary, opacity: 0 }
]
const DEFAULT_CENTER = { x: 0.5, y: 1 }
const DEFAULT_RADIUS = { x: 0.75, y: 1 }

/** A size callback, as opposed to an element builder (builders carry `attrs`). */
const isChildrenFactory = (
  children: unknown
): children is (h: AnyH, size: { width: number; height: number }) => unknown =>
  typeof children === "function" && !("attrs" in (children as object))

const isVisiblePhase = (phase: string): boolean =>
  phase === "revealing" || phase === "ready" || phase === "exitingReady"

/**
 * Fill clipped to the region between a series and the top (or bottom) of the
 * plot, e.g. a sky glow that only shows above the line. The clip path is the
 * same animated path as `Line` (`animatedSeriesPath`, closed to the plot
 * edge), so it stays glued to the stroke through data morphs, y-domain tweens
 * and the reveal clip. Fades in once the line has revealed. List it before the
 * `Line`.
 */
export function LineBackdrop(props: LineBackdropProps): ChartChild {
  const {
    dataKey,
    yAxisId,
    side = "above",
    curve = curveNatural,
    animate = true,
    stops = DEFAULT_STOPS,
    center = DEFAULT_CENTER,
    radius = DEFAULT_RADIUS,
    opacity = 1,
    children
  } = props
  return {
    kind: "LineBackdrop",
    layer: "pre",
    render: (h, ctx: ChartCtx, index) => {
      const { innerHeight, innerWidth, chartPhase, isLoaded, enterTransition } = ctx
      const uid = `${ctx.id}-${index}`.replace(/:/g, "")
      const clipId = `line-backdrop-clip-${dataKey}-${uid}`
      const gradientId = `line-backdrop-gradient-${dataKey}-${uid}`

      const animated = animatedSeriesPath(h, ctx, {
        dataKey,
        yAxisId,
        curve,
        enabled: animate,
        slot: `backdrop-${index}`,
        closeY: side === "above" ? 0 : innerHeight
      })
      if (!isVisiblePhase(chartPhase) || !animated.pathD || innerWidth <= 0 || innerHeight <= 0) return []

      const cx = innerWidth * center.x
      const cy = innerHeight * center.y
      const rx = Math.max(1, innerWidth * radius.x)
      const ry = Math.max(1, innerHeight * radius.y)

      // Hold back until the line has revealed, then fade in (like `Background`).
      const enterFade: Transition =
        reducedMotion()
          ? { duration: 0 }
          : enterTransition && typeof enterTransition === "object"
          ? enterTransition
          : { duration: BACKDROP_ENTER_FADE_MS / 1000, ease: "easeOut" }

      const group = motionEl(
        h.g.attrs({ opacity: "0", "pointer-events": "none" }),
        {
          initial: { opacity: 0 },
          animate: { opacity: isLoaded ? opacity : 0 },
          transition: isLoaded ? enterFade : { duration: 0 }
        }
      )

      return keyed(
        `backdrop-${dataKey}-${index}`,
        group.children(
          h.defs.children(
            h.clipPath.attr("id", clipId).children(animated.path),
            children
              ? null
              : h.radialGradient
                  .attrs(
                    attrsOf({
                      cx,
                      cy,
                      gradientTransform: `translate(${cx} ${cy}) scale(1 ${ry / rx}) translate(${-cx} ${-cy})`,
                      gradientUnits: "userSpaceOnUse",
                      id: gradientId,
                      r: rx
                    })
                  )
                  .children(
                    ...stops.map((stop) =>
                      h.stop.attr("offset", String(stop.offset)).key(`${stop.offset}-${stop.color}`).style({
                        stopColor: stop.color,
                        stopOpacity: String(stop.opacity ?? 1)
                      })
                    )
                  )
          ),
          h.g.attr("clip-path", `url(#${clipId})`).children(
            children
              ? ((isChildrenFactory(children)
                  ? children(h, { width: innerWidth, height: innerHeight })
                  : children) as never)
              : h.rect.attrs({ fill: `url(#${gradientId})`, height: String(innerHeight), width: String(innerWidth) })
          )
        )
      )
    }
  }
}

export default LineBackdrop
