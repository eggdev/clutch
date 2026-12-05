import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"
import { anchor, MotionTargets } from "./radial-motion"
import { type RadarChild, type RadarCtx, radarCssVars } from "./radar-context"
import { animateMountProgress } from "./use-mount-progress"

export interface RadarAreaProps {
  /** Index of this area in the data array */
  index: number
  /** Optional color override */
  color?: string | undefined
  /** Show data point circles. Default: true */
  showPoints?: boolean | undefined
  /** Show stroke outline on the polygon. Default: true */
  showStroke?: boolean | undefined
  /** Show glow effect on hover. Default: false */
  showGlow?: boolean | undefined
  /** Additional class name */
  className?: string | undefined
}

const getStrokeWidth = (isHovered: boolean) => (isHovered ? 3 : 2)

type Position = { readonly x: number; readonly y: number }

function positionsToPath(positions: ReadonlyArray<Position>): string {
  if (positions.length === 0) return ""
  return `M ${positions.map((p) => `${p.x},${p.y}`).join(" L ")} Z`
}

interface AreaSpec {
  readonly animate: boolean
  readonly targets: ReadonlyArray<Position>
  readonly hovered: boolean
  readonly otherHovered: boolean
  readonly showStroke: boolean
  readonly showPoints: boolean
  readonly glow: string
  readonly delay: number
  readonly transition: Transition | null
  readonly replay: string
}

const gTransitions = {
  opacity: { duration: 0.15 },
  scale: { type: "spring", stiffness: 400, damping: 25 }
}
const pathTransitions = { fillOpacity: { duration: 0.2 }, strokeWidth: { duration: 0.2 } }

const scaled = (positions: ReadonlyArray<Position>, t: number) => positions.map((p) => ({ x: p.x * t, y: p.y * t }))

/**
 * The area (`motion.g`): it fades in and scales on hover with the group's own
 * motion; the polygon and the points grow from the center with
 * `useMountProgress` and then swap to static ones (`useEnterComplete`). The
 * progress runs even with `animate` off, as in the original.
 */
const RadarAreaMount = Mount.make(
  "RadarArea",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      let s = JSON.parse(spec) as AreaSpec
      const g = new MotionTargets(node, { styleOpacity: true })
      const path = node.children[0] as SVGPathElement
      const circles = [...node.children].slice(1) as SVGCircleElement[]
      const pathTargets = new MotionTargets(path)
      let complete = false
      let progress = 0
      let replay = s.replay
      let stopProgress: (() => void) | undefined

      const gTarget = () => ({ opacity: s.otherHovered ? 0.3 : 1, scale: s.hovered ? 1.05 : 1 })
      const fillOpacity = () => (s.hovered ? 0.35 : 0.15)
      const strokeWidth = () => (s.showStroke ? getStrokeWidth(s.hovered) : 0)

      const writeEnter = () => {
        path.setAttribute("d", positionsToPath(scaled(s.targets, progress)))
        circles.forEach((c, i) => {
          const p = s.targets[i]
          if (p === undefined) return
          c.setAttribute("cx", String(p.x * progress))
          c.setAttribute("cy", String(p.y * progress))
        })
      }
      // The static path and points of an area that has entered: React renders them with plain props.
      const writeStatic = () => {
        path.setAttribute("d", positionsToPath(s.targets))
        path.setAttribute("fill-opacity", String(fillOpacity()))
        path.setAttribute("stroke-width", String(strokeWidth()))
        path.style.filter = s.glow
        circles.forEach((c, i) => {
          const p = s.targets[i]
          if (p === undefined) return
          c.setAttribute("cx", String(p.x))
          c.setAttribute("cy", String(p.y))
        })
      }
      const finish = () => {
        complete = true
        stopProgress?.()
        stopProgress = undefined
        pathTargets.stop()
        path.style.removeProperty("fill-opacity")
        path.style.removeProperty("stroke-width")
        writeStatic()
      }
      const start = () => {
        stopProgress?.()
        stopProgress = animateMountProgress({
          enterTransition: s.transition ?? undefined,
          delaySeconds: s.delay,
          onUpdate: (p) => {
            progress = p
            if (complete) return
            if (p >= 1) finish()
            else writeEnter()
          }
        })
      }

      // motion.g: initial opacity (0 when animating, else 1), then animate.
      g.jump({ opacity: s.animate ? 0 : 1 })
      g.to(gTarget(), gTransitions)
      // motion.path: `initial={false}` at the animate target.
      pathTargets.jump({ fillOpacity: fillOpacity(), strokeWidth: strokeWidth() })
      start()

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          stopProgress?.()
          g.stop()
          pathTargets.stop()
        })
      )

      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          const previous = s
          s = JSON.parse(next) as AreaSpec
          g.to(gTarget(), gTransitions)
          if (complete) {
            writeStatic()
            return
          }
          if (s.replay !== replay || s.delay !== previous.delay) {
            replay = s.replay
            start()
          }
          pathTargets.to({ fillOpacity: fillOpacity(), strokeWidth: strokeWidth() }, pathTransitions)
          writeEnter()
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

export function RadarArea(options: RadarAreaProps): RadarChild {
  return { kind: "RadarArea", layer: "svg", render: (h, ctx: RadarCtx) => radarArea(h, ctx, options) }
}

function radarArea(h: AnyH, ctx: RadarCtx, options: RadarAreaProps) {
  const { index, showPoints = true, showStroke = true, showGlow = false, className = "" } = options
  const { data, metrics, levels, animate, enterDurationMs, staggerScale, enterTransition, motionReplayKey, getPointPosition } =
    ctx

  const durationFactor = enterDurationMs / 1100
  const areaData = data[index]
  if (!areaData) return null

  const targets = metrics.map((metric, i) => getPointPosition(i, areaData.values[metric.key] ?? 0))

  const gridStagger = 0.08 * staggerScale * durationFactor
  const campaignBaseDelay = (levels * gridStagger + 0.2) * durationFactor
  const campaignStagger = 0.15 * staggerScale * durationFactor
  const animationDelay = campaignBaseDelay + index * campaignStagger

  const color = options.color || ctx.getColor(index)
  const isHovered = ctx.hoveredIndex === index
  const isOtherHovered = ctx.hoveredIndex !== null && ctx.hoveredIndex !== index
  const glow = showGlow && isHovered ? `drop-shadow(0 0 0.75rem ${color})` : "none"

  const spec: AreaSpec = {
    animate,
    targets,
    hovered: isHovered,
    otherHovered: isOtherHovered,
    showStroke,
    showPoints,
    glow,
    delay: animationDelay,
    transition: enterTransition ?? null,
    replay: `${motionReplayKey}-${index}`
  }

  // The first paint: the polygon collapsed at the center, the group at its initial opacity.
  const first = anchor(`${ctx.id}:area:${index}`, () => ({
    d: positionsToPath(scaled(targets, 0)),
    fillOpacity: isHovered ? 0.35 : 0.15,
    strokeWidth: showStroke ? getStrokeWidth(isHovered) : 0,
    filter: glow,
    opacity: animate ? "0" : "1"
  }))

  return h.g
    .key(`area-${index}`)
    .attr("class", className)
    .style({
      opacity: first.opacity,
      transform: "none",
      transformOrigin: "50% 50%",
      transformBox: "fill-box",
      cursor: "pointer"
    } as never)
    .onMount(RadarAreaMount({ spec: JSON.stringify(spec) }))
    .on("mouseenter" as never, ctx.msg.Hovered({ index }) as never)
    .on("mouseleave" as never, ctx.msg.Hovered({ index: null }) as never)
    .children(
      h.path.key("shape").attrs({
        d: first.d,
        fill: color,
        "fill-opacity": String(first.fillOpacity),
        stroke: showStroke ? color : "none",
        "stroke-linejoin": "round",
        "stroke-width": String(first.strokeWidth)
      }).style({ filter: first.filter }),
      showPoints
        ? targets.map((_, i) =>
            h.el("circle").key(`point-${metrics[i]?.key ?? i}`).attrs({
              cx: "0",
              cy: "0",
              fill: color,
              r: String(isHovered ? 6 : 4),
              stroke: radarCssVars.background,
              "stroke-width": "2"
            })
          )
        : null
    )
}

export default RadarArea
