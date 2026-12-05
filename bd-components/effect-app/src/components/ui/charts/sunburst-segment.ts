import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"
import { anchor, MotionTargets } from "./radial-motion"
import { type ArcGeometry, applyHoverGrow, arcPath, transitionGeometry } from "./sunburst"
import { type SunburstChild, type SunburstCtx, sunburstCssVars } from "./sunburst-context"
import { animateMountProgress } from "./use-mount-progress"

const HOVER_DIM_TRANSITION = { duration: 0.16, ease: "easeOut" as const }

export interface SunburstSegmentProps {
  index: number
  /** Optional color override */
  color?: string | undefined
  /** Optional fill override (patterns/gradients) */
  fill?: string | undefined
  /** Optional fill opacity override */
  fillOpacity?: number | undefined
}

interface SegmentSpec {
  /** Null while the arc is out of view (the React component stays mounted and renders nothing). */
  readonly base: ArcGeometry | null
  readonly visual: ArcGeometry | null
  readonly delay: number
  readonly transition: Transition | null
  readonly replay: string
  readonly skip: boolean
  readonly layerOpacity: number
}

/**
 * The segment group (`motion.g`): it scales in with `useMountProgress` while
 * its hit and visible paths sweep clockwise, then swaps to the static paths
 * (`useEnterComplete`), which follow the zoom and hover geometry of the
 * chart's state. Its opacity dims with a tween when another arc is hovered.
 */
const SegmentMount = Mount.make(
  "SunburstSegment",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      let s = JSON.parse(spec) as SegmentSpec
      const g = new MotionTargets(node)
      const hit = node.children[0] as SVGPathElement
      const visual = node.children[1] as SVGPathElement
      let complete = s.skip
      let progress = 0
      let replay = s.replay
      let stop: (() => void) | undefined

      const writePaths = () => {
        if (!(s.base && s.visual)) {
          hit.setAttribute("d", "")
          visual.setAttribute("d", "")
          return
        }
        const p = complete ? 1 : progress
        hit.setAttribute("d", arcPath(s.base, p, 1) ?? "")
        visual.setAttribute("d", arcPath(s.visual, p, 1) ?? "")
      }
      const finish = () => {
        complete = true
        stop?.()
        stop = undefined
        g.jump({ scale: 1 })
        writePaths()
      }
      const start = () => {
        stop?.()
        stop = animateMountProgress({
          enterTransition: s.transition ?? undefined,
          delaySeconds: s.delay,
          onUpdate: (p) => {
            progress = p
            if (complete) return
            if (p >= 1) finish()
            else {
              g.jump({ scale: p })
              writePaths()
            }
          }
        })
      }

      g.jump({ opacity: s.layerOpacity })
      if (!s.skip) {
        g.jump({ scale: 0 })
        start()
      }
      writePaths()

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          stop?.()
          g.stop()
        })
      )

      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          const previous = s
          s = JSON.parse(next) as SegmentSpec
          if (!complete && (s.replay !== replay || s.delay !== previous.delay)) {
            replay = s.replay
            start()
          }
          g.to({ opacity: s.layerOpacity }, { opacity: HOVER_DIM_TRANSITION })
          writePaths()
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

export function SunburstSegment(options: SunburstSegmentProps): SunburstChild {
  return {
    kind: "SunburstSegment",
    layer: "svg",
    index: options.index,
    render: (h, ctx: SunburstCtx) => sunburstSegment(h, ctx, options)
  }
}

function sunburstSegment(h: AnyH, ctx: SunburstCtx, options: SunburstSegmentProps) {
  const { index } = options
  const {
    arcs,
    focus,
    prevFocus,
    maxDepth,
    radius,
    zoomT,
    enterTiming,
    enterTransition,
    playKey,
    skipEnterAnimation,
    growAmountForArc,
    getFill,
    getFillOpacity,
    isRelated,
    maxExpandedThickness
  } = ctx

  const arc = arcs[index]
  if (!arc) return null
  const segmentDelay = enterTiming.segmentDelays.get(arc.id)?.delay ?? 0

  // React returns null here but keeps the component (and its enter state)
  // mounted; keep the group so a segment that comes back into view does not
  // replay its enter.
  const transition = transitionGeometry(arc, prevFocus, focus, maxDepth, radius, zoomT)
  const visualOrNull = transition ? applyHoverGrow(transition, arc.id, growAmountForArc, maxExpandedThickness) : null
  const fullHitPath = transition ? arcPath(transition, 1, 1) : null
  const fullVisualPath = visualOrNull ? arcPath(visualOrNull, 1, 1) : null
  const visible = Boolean(transition && visualOrNull && fullHitPath && fullVisualPath)
  const base = visible ? transition : null
  const visualGeometry = visible ? visualOrNull : null

  const relativeDepth = arc.depth - focus.depth
  const segmentFill = getFill(index, options.fill, options.color)
  const fillOpacity = options.fillOpacity ?? getFillOpacity(relativeDepth)
  const related = isRelated(arc)
  const layerOpacity = related ? 1 : 0.25

  const spec: SegmentSpec = {
    base,
    visual: visualGeometry,
    delay: segmentDelay,
    transition: enterTransition ?? null,
    replay: `${playKey}-enter-${arc.id}`,
    skip: skipEnterAnimation,
    layerOpacity
  }

  // First paint: the segment collapsed at the center (or whole, when the enter is skipped).
  const first = anchor(`${ctx.id}:segment:${arc.id}:${spec.replay}`, () => ({
    skip: skipEnterAnimation,
    hit: !base ? "" : skipEnterAnimation ? (fullHitPath ?? "") : (arcPath(base, 0, 1) ?? ""),
    visual: !(base && visualGeometry)
      ? ""
      : skipEnterAnimation
      ? (fullVisualPath ?? "")
      : (arcPath(visualGeometry, 0, 1) ?? "")
  }))

  let group = h.g
    .key(`segment-${arc.id}`)
    .style({
      cursor: arc.hasChildren ? "pointer" : "default",
      transformOrigin: "50% 50%",
      transformBox: "fill-box",
      transform: first.skip ? "none" : "scale(0)"
    } as never)
    .onMount(SegmentMount({ spec: JSON.stringify(spec) }))
    .on("pointerenter", ctx.msg.Hovered({ index }) as never)
  if (arc.hasChildren) group = group.on("click", ctx.msg.ZoomTo({ id: arc.id }) as never)

  return group.children(
    h.path.key("hit").attrs({ d: first.hit, fill: "transparent" }),
    h.path.key("visual").attrs({
      d: first.visual,
      fill: segmentFill,
      "fill-opacity": String(fillOpacity),
      "pointer-events": "none",
      stroke: sunburstCssVars.ring,
      "stroke-linejoin": "round",
      "stroke-width": "1"
    })
  )
}

export default SunburstSegment
