import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { Transition } from "@/lib/motion"
import type { AnyH } from "./chart-context"
import { arcPathD, anchor, HOVER_SPRING, MotionTargets } from "./radial-motion"
import { getRingHitRadii, ringCssVars, type RingChild, type RingCtx } from "./ring-context"
import { animateMountProgress } from "./use-mount-progress"

export type RingLineCap = "round" | "butt"

export interface RingProps {
  index: number
  color?: string | undefined
  /** Animate the ring on mount. Default: true */
  animate?: boolean | undefined
  /** Show glow on hover. Default: true */
  showGlow?: boolean | undefined
  lineCap?: RingLineCap | undefined
}

function ringHoverScale(isHovered: boolean, isPushedOut: boolean): number {
  if (isHovered) return 1.03
  if (isPushedOut) return 1.02
  return 1
}

interface RingSpec {
  readonly animate: boolean
  readonly inner: number
  readonly outer: number
  readonly start: number
  readonly end: number
  readonly corner: number
  /** value / maxValue */
  readonly progress: number
  readonly scale: number
  readonly opacity: number
  readonly hovered: boolean
  readonly expandDelay: number
  readonly progressDelay: number
  readonly transition: Transition | null
  readonly glow: string
  readonly color: string
}

const progressEnd = (s: RingSpec, fraction: number) => s.start + (s.end - s.start) * s.progress * fraction
const progressPathAt = (s: RingSpec, fraction: number): string => {
  const end = progressEnd(s, fraction)
  if (end <= s.start + 0.01) return ""
  return arcPathD(s.inner, s.outer, s.start, end, s.corner)
}

const transitions = {
  scale: HOVER_SPRING,
  opacity: { duration: 0.15 }
}

/**
 * The ring layer (`motion.g`): it scales in (`useMountProgress`), the progress
 * arc sweeps in after it, then hover scales it (and fades it) with a spring.
 *
 * `motion` does not apply the fade of a ring that entered with `animate`
 * until that ring has been hovered itself: the `opacity` of its first style
 * stays, and only the attribute changes (observed in the original). The port
 * does the same, and a ring with `animate` off, whose style has no opacity,
 * fades from the start.
 */
const RingMount = Mount.make(
  "RingLayer",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      let s = JSON.parse(spec) as RingSpec
      const targets = new MotionTargets(node)
      // The progress path is not in the view: the original renders it only
      // once the expand is done (always while the sweep runs, then only when
      // it has a length), so the mount adds and removes it.
      let progressEl: SVGPathElement | undefined
      let expandComplete = !s.animate
      let progressComplete = !s.animate
      let expandProgress = 0
      let progressFraction = 0
      let stopExpand: (() => void) | undefined
      let stopProgress: (() => void) | undefined
      let attrOpacity: number | undefined
      // Once the ring has been hovered, its fade is written to the style too.
      let styleLive = false

      const writeProgress = () => {
        if (!expandComplete) return
        const d = progressComplete ? progressPathAt(s, 1) : progressPathAt(s, progressFraction)
        if (progressComplete && d === "") {
          progressEl?.remove()
          progressEl = undefined
          return
        }
        if (progressEl === undefined) {
          progressEl = document.createElementNS("http://www.w3.org/2000/svg", "path")
          node.appendChild(progressEl)
        }
        progressEl.setAttribute("d", d)
        progressEl.setAttribute("fill", s.color)
      }
      // The hover target of a ring that has entered: scale by spring, fade by tween (or the attribute).
      const applyHover = (jump: boolean) => {
        if (s.animate) {
          if (s.hovered) styleLive = true
          if (jump) targets.jump({ scale: s.scale })
          else if (styleLive) targets.to({ scale: s.scale, opacity: s.opacity }, transitions)
          else targets.to({ scale: s.scale }, transitions)
          // motion renders no `opacity` attribute until the value moves off 1.
          if (!styleLive && attrOpacity !== s.opacity && (attrOpacity !== undefined || s.opacity !== 1)) {
            attrOpacity = s.opacity
            node.setAttribute("opacity", String(s.opacity))
          }
        } else if (jump) targets.jump({ scale: s.scale, opacity: s.opacity })
        else targets.to({ scale: s.scale, opacity: s.opacity }, transitions)
      }
      const finishExpand = () => {
        expandComplete = true
        stopExpand?.()
        stopExpand = undefined
        targets.jump({ scale: 1 })
        applyHover(false)
        writeProgress()
      }
      const finishProgress = () => {
        progressComplete = true
        stopProgress?.()
        stopProgress = undefined
        writeProgress()
      }
      const startExpand = () => {
        stopExpand?.()
        stopExpand = animateMountProgress({
          enterTransition: s.transition ?? undefined,
          delaySeconds: s.expandDelay,
          onUpdate: (p) => {
            expandProgress = p
            if (expandComplete) return
            if (p >= 1) finishExpand()
            else targets.jump({ scale: p })
          }
        })
      }
      const startProgress = () => {
        stopProgress?.()
        stopProgress = animateMountProgress({
          enterTransition: s.transition ?? undefined,
          delaySeconds: s.progressDelay,
          onUpdate: (p) => {
            progressFraction = p
            if (progressComplete) return
            if (p >= 1) finishProgress()
            else if (expandComplete) writeProgress()
          }
        })
      }

      if (s.animate) {
        targets.jump({ scale: 0 })
        startExpand()
        startProgress()
      } else {
        writeProgress()
        applyHover(true)
      }

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          stopExpand?.()
          stopProgress?.()
          targets.stop()
          progressEl?.remove()
          progressEl = undefined
        })
      )

      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          const previous = s
          s = JSON.parse(next) as RingSpec
          if (!expandComplete && (s.expandDelay !== previous.expandDelay)) startExpand()
          if (!progressComplete && (s.progressDelay !== previous.progressDelay)) startProgress()
          if (expandComplete) {
            applyHover(false)
            writeProgress()
          }
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/**
 * A ring of the chart: the ring at `index` of the chart's data: a static hit
 * band that takes the hover, and the visible layer (background, progress).
 */
export function Ring(options: RingProps): RingChild {
  return {
    kind: "Ring",
    layer: "svg",
    render: (h, ctx: RingCtx) => ring(h, ctx, options)
  }
}

function ring(h: AnyH, ctx: RingCtx, options: RingProps) {
  const { index, animate = true, showGlow = true, lineCap = "round" } = options
  const ringData = ctx.data[index]
  if (!ringData) return null

  if (ctx.geometryScrubbing) return null

  const { innerRadius, outerRadius } = ctx.getRingRadii(index)
  const color = options.color || ctx.getColor(index)
  const { startAngle, endAngle } = ctx

  const isHovered = ctx.hoveredIndex === index
  const isFaded = ctx.hoveredIndex !== null && ctx.hoveredIndex !== index
  const isPushedOut = ctx.hoveredIndex !== null && ctx.hoveredIndex < index

  const cornerRadius = lineCap === "round" ? (outerRadius - innerRadius) / 2 : 0
  const bgPath = arcPathD(innerRadius, outerRadius, startAngle, endAngle, cornerRadius)

  const spec: RingSpec = {
    animate,
    inner: innerRadius,
    outer: outerRadius,
    start: startAngle,
    end: endAngle,
    corner: cornerRadius,
    progress: ringData.value / ringData.maxValue,
    scale: ringHoverScale(isHovered, isPushedOut),
    opacity: isFaded ? 0.35 : 1,
    hovered: isHovered,
    expandDelay: index * 0.08 * ctx.enterStaggerScale,
    progressDelay: (0.6 + index * 0.1) * ctx.enterStaggerScale,
    transition: ctx.enterTransition ?? null,
    glow: showGlow && isHovered ? `drop-shadow(0 0 0.75rem ${color})` : "none",
    color
  }

  // Static hit band (does not scale with hover) so the pointer can't fall
  // off the edge of a growing ring and flicker between hover states.
  const hitRadii = getRingHitRadii(index, ctx.baseInnerRadius, ctx.strokeWidth, ctx.ringGap)
  const hitboxPath = arcPathD(hitRadii.innerRadius, hitRadii.outerRadius, startAngle, endAngle, 0)

  const first = anchor(`${ctx.id}:ring:${index}`, () => ({
    scale: animate ? 0 : spec.scale,
    filter: spec.glow
  }))

  const layer = h.g
    .key("layer")
    .attr("pointer-events", "none")
    .style(
      {
        transformOrigin: "50% 50%",
        transformBox: "fill-box",
        filter: first.filter,
        transform: first.scale === 1 ? "none" : `scale(${first.scale})`,
        ...(animate ? { opacity: "1" } : {})
      } as never
    )
    .onMount(RingMount({ spec: JSON.stringify(spec) }))
    .children(
      h.path.key("bg").attrs({ d: bgPath, fill: ringCssVars.ringBackground })
    )

  return h.g
    .key(`ring-${index}`)
    .children(
      h.path
        .key("hit")
        .attrs({ d: hitboxPath, fill: "transparent" })
        .style({ cursor: "pointer" })
        .on("mouseenter" as never, ctx.msg.Hovered({ index }) as never)
        .on("mouseleave" as never, ctx.msg.Hovered({ index: null }) as never),
      layer
    )
}

export default Ring
