import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"
import { springNumber, type SpringNumber } from "./chart-motion"
import type { PieChild, PieCtx } from "./pie-context"
import { anchor, arcPathD, HOVER_SPRING, MotionTargets } from "./radial-motion"
import { animateMountProgress } from "./use-mount-progress"

// Calculate the translation offset for a slice to "pop out" along its radial axis
function getSliceOffset(startAngle: number, endAngle: number, distance: number): { x: number; y: number } {
  // The midpoint angle of the slice. In d3-shape, 0 radians is at 12 o'clock
  // and angles increase clockwise, so the outward direction is
  // x = sin(angle), y = -cos(angle).
  const midAngle = (startAngle + endAngle) / 2
  return { x: Math.sin(midAngle) * distance, y: -Math.cos(midAngle) * distance }
}

/** Hover effect types */
export type PieSliceHoverEffect = "translate" | "grow" | "none"

export interface PieSliceProps {
  /** Index of the slice in the data array */
  index: number
  /** Optional color override - falls back to data color or palette */
  color?: string | undefined
  /** Optional fill override for patterns/gradients (e.g., "url(#patternId)") */
  fill?: string | undefined
  /** Animate the slice on mount. Default: true */
  animate?: boolean | undefined
  /** Show glow effect on hover. Default: false */
  showGlow?: boolean | undefined
  /**
   * Hover effect type. Default: "translate"
   * - "translate": Slice moves outward along its radial axis
   * - "grow": Slice extends its outer radius (gets longer)
   * - "none": No hover animation
   */
  hoverEffect?: PieSliceHoverEffect | undefined
  /** Distance in pixels for hover effect (translate distance or grow amount). Defaults to PieChart's hoverOffset */
  hoverOffset?: number | undefined
  /** Additional CSS class */
  className?: string | undefined
}

interface SliceSpec {
  readonly effect: PieSliceHoverEffect
  readonly animate: boolean
  readonly inner: number
  readonly outer: number
  readonly start: number
  readonly end: number
  readonly corner: number
  readonly pad: number
  /** Distance of the hover effect (0 for `none`). */
  readonly offset: number
  readonly hovered: boolean
  readonly faded: boolean
  readonly glow: string | null
  readonly delay: number
  readonly transition: Transition | null
  readonly replay: string
}

const hitPath = (s: SliceSpec) => arcPathD(s.inner, s.outer, s.start, s.end, s.corner, s.pad)
const grownRadius = (s: SliceSpec) => (s.hovered ? s.outer + s.offset : s.outer)
const grownPath = (s: SliceSpec) => arcPathD(s.inner, grownRadius(s), s.start, s.end, s.corner, s.pad)
const glowFilter = (s: SliceSpec) => (s.glow === null ? "none" : `drop-shadow(0 0 0.75rem ${s.glow})`)

/** The slice's path while it enters: the arc swept to `progress` of its angle, at `outerRadius`. */
function enterPath(s: SliceSpec, progress: number, outerRadius: number): string {
  const currentEndAngle = s.start + (s.end - s.start) * progress
  if (currentEndAngle <= s.start + 0.01) return ""
  return arcPathD(s.inner, outerRadius, s.start, currentEndAngle, s.corner, s.pad)
}

const targetOf = (s: SliceSpec, enterDone: boolean): Record<string, number | string> => {
  const opacity = s.faded ? 0.4 : 1
  if (s.effect === "grow") return enterDone ? { opacity, d: grownPath(s) } : { opacity }
  const offset = s.effect === "none" ? { x: 0, y: 0 } : getSliceOffset(s.start, s.end, s.offset)
  return s.hovered ? { opacity, x: offset.x, y: offset.y } : { opacity, x: 0, y: 0 }
}

const transitions = {
  opacity: { duration: 0.15 },
  x: HOVER_SPRING,
  y: HOVER_SPRING,
  d: HOVER_SPRING
}

/**
 * The visible path of a slice: the enter sweep (`useMountProgress`), then the
 * hover effect (`motion.path animate`) once the enter has completed.
 */
const PieSliceMount = Mount.make(
  "PieSlice",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      let s = JSON.parse(spec) as SliceSpec
      const targets = new MotionTargets(node)
      const el = node as SVGPathElement
      let complete = !s.animate
      let progress = 0
      let stopProgress: (() => void) | undefined
      let grow: SpringNumber | undefined
      let replay = s.replay
      let growValue = grownRadius(s)

      const writeEnter = () => {
        if (!complete) el.setAttribute("d", enterPath(s, progress, s.effect === "grow" ? growValue : s.outer))
      }
      const writeFilter = () => {
        el.style.filter = glowFilter(s)
      }
      const finish = () => {
        complete = true
        // motion keeps the first `style.filter` of an element it renders: the swap to the static path
        // (a new element in React) is where the filter is read again, and never after.
        writeFilter()
        stopProgress?.()
        stopProgress = undefined
        grow?.destroy()
        grow = undefined
        if (s.effect === "grow") targets.jump({ d: grownPath(s) })
        else el.setAttribute("d", hitPath(s))
        targets.to(targetOf(s, true), transitions)
      }
      const startEnter = () => {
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

      if (s.animate) {
        if (s.effect === "grow") {
          grow = springNumber(growValue, { stiffness: 400, damping: 25 }, (v) => {
            growValue = v
            writeEnter()
          })
        }
        targets.jump(targetOf(s, false))
        startEnter()
      } else {
        el.setAttribute("d", s.effect === "grow" ? grownPath(s) : hitPath(s))
        targets.jump(targetOf(s, true))
      }
      writeFilter()

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          stopProgress?.()
          grow?.destroy()
          targets.stop()
        })
      )

      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          const previous = s
          s = JSON.parse(next) as SliceSpec
          if (!complete) {
            if (s.replay !== replay || s.delay !== previous.delay) {
              replay = s.replay
              startEnter()
            }
            if (s.effect === "grow") grow?.set(grownRadius(s))
            targets.to(targetOf(s, false), transitions)
            writeEnter()
            return
          }
          if (s.effect !== "grow" && hitPath(s) !== hitPath(previous)) el.setAttribute("d", hitPath(s))
          targets.to(targetOf(s, true), transitions)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/**
 * A slice of the pie. The slice at `index` of the chart's data: a transparent
 * hitbox that takes the hover, and the visible path that animates.
 */
export function PieSlice(options: PieSliceProps): PieChild {
  return {
    kind: "PieSlice",
    layer: "svg",
    render: (h, ctx: PieCtx) => pieSlice(h, ctx, options)
  }
}

function pieSlice(h: AnyH, ctx: PieCtx, options: PieSliceProps) {
  const { index, animate = true, showGlow = false, hoverEffect = "translate" } = options
  const arcData = ctx.arcs[index]
  if (!arcData) return null

  // Use prop if provided, otherwise use context value
  const hoverOffset = options.hoverOffset ?? ctx.hoverOffset
  const color = options.color || ctx.getColor(index)
  const fill = options.fill || ctx.getFill(index)

  if (ctx.geometryScrubbing) {
    const scrubPath = ctx.scrubSlicePaths?.[index]
    if (!scrubPath) return null
    return h.path.key(`scrub-${index}`).attrs({ d: scrubPath, fill, "pointer-events": "none" })
  }

  const isHovered = ctx.hoveredIndex === index
  const isFaded = ctx.hoveredIndex !== null && ctx.hoveredIndex !== index

  const spec: SliceSpec = {
    effect: hoverEffect,
    animate,
    inner: ctx.innerRadius,
    outer: ctx.outerRadius,
    start: arcData.startAngle,
    end: arcData.endAngle,
    corner: ctx.cornerRadius,
    pad: arcData.padAngle,
    offset: animate && hoverEffect === "none" ? 0 : hoverOffset,
    hovered: isHovered && (animate || hoverEffect !== "none"),
    faded: isFaded,
    glow: showGlow && isHovered ? color : null,
    delay: (0.1 + index * 0.08) * ctx.enterStaggerScale,
    transition: ctx.enterTransition ?? null,
    replay: ctx.replayKey
  }
  const hit = hitPath(spec)

  const first = anchor(`${ctx.id}:slice:${index}`, () => ({
    d: animate ? "" : hoverEffect === "grow" ? grownPath(spec) : hit,
    opacity: isFaded ? "0.4" : "1",
    filter: glowFilter(spec)
  }))

  const visible = h.path
    .key("visible")
    .attrs({ d: first.d, fill, opacity: first.opacity, "pointer-events": "none" })
    .style(
      (hoverEffect === "grow"
        ? { filter: first.filter }
        : { filter: first.filter, transform: "none", transformOrigin: "50% 50%", transformBox: "fill-box" }) as never
    )
    .onMount(PieSliceMount({ spec: JSON.stringify(spec) }))

  return h.g
    .key(`slice-${index}`)
    .style({ cursor: "pointer" })
    .children(
      // Invisible hitbox - stays in place, handles hover events
      h.path
        .key("hit")
        .attrs({ d: hit, fill: "transparent" })
        .on("pointerenter", ctx.msg.Hovered({ index }) as never)
        .on("pointerleave", ctx.msg.Hovered({ index: null }) as never),
      // Visible slice - animates based on hover effect, no pointer events
      visible
    )
}

export default PieSlice
