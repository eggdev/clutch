import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import { reducedMotion, type Transition } from "@/lib/motion"
import { clipRevealTransition } from "./animation"
import { ChartMessage } from "./chart-message"
import { tween } from "./chart-motion"
import type { AnyH } from "./chart-context"

export type ChartRevealClipMode = "reveal" | "conceal"

export interface ChartRevealClipOptions {
  clipPathId: string
  height: number
  targetWidth: number
  enterTransition?: Transition | undefined
  /** Bumps when motion settings change to replay the reveal. */
  revealEpoch: number
  /** Extra inset around the clip rect so edge glyphs are not cut off. */
  padding?: number
  /** Vertical inset above and below the clip rect. Defaults to `padding`. */
  paddingY?: number | undefined
  /** When false, clip stays at full width (no grow animation). */
  animating?: boolean
  /** Reveal grows 0 -> full; conceal shrinks full -> 0 (ready -> loading). */
  mode?: ChartRevealClipMode
}

interface ClipSpec {
  mode: ChartRevealClipMode
  paddedWidth: number
  padding: number
  duration: number
  delay: number
  ease: number[] | string
}

/**
 * The animated rect of `ChartRevealClip`: `width` 0 -> full (reveal), or width
 * full -> 0 with `x` moving to the right edge (conceal). A finished conceal
 * sends `RevealConcealComplete`.
 */
const RevealClipMount = Mount.makeStream(
  "ChartRevealClipRect",
  { args: { spec: Schema.String } },
  (node: Element, { spec }) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        const s = JSON.parse(spec) as ClipSpec
        const rightEdge = -s.padding + s.paddedWidth
        const write = (width: number, x: number) => {
          node.setAttribute("width", String(width))
          node.setAttribute("x", String(x))
        }
        const done = () => {
          if (s.mode === "conceal") Queue.offerUnsafe(queue, ChartMessage.RevealConcealComplete())
        }
        if (reducedMotion()) {
          if (s.mode === "conceal") write(0, rightEdge)
          else write(s.paddedWidth, -s.padding)
          done()
          return
        }
        let controls: { stop(): void } | undefined
        const timer = setTimeout(() => {
          controls = tween({
            duration: s.duration,
            ease: s.ease,
            onUpdate: (p) => {
              if (s.mode === "conceal") write((1 - p) * s.paddedWidth, -s.padding + p * s.paddedWidth)
              else write(p * s.paddedWidth, -s.padding)
            },
            onComplete: done
          })
        }, s.delay * 1000)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            clearTimeout(timer)
            controls?.stop()
          })
        )
      })
    )
)

/**
 * Left-to-right clip reveal for cartesian series: grows the clip rect width
 * 0 -> full (true LTR; scaleX is avoided, it reveals from the center).
 *
 * The rect renders its first-paint size and keeps it on every render; the
 * mount writes the animated `width` / `x`.
 */
export function ChartRevealClip(h: AnyH, options: ChartRevealClipOptions) {
  const {
    clipPathId,
    height,
    targetWidth,
    enterTransition,
    revealEpoch,
    padding = 0,
    paddingY = padding,
    animating = true,
    mode = "reveal"
  } = options
  const transition = clipRevealTransition(enterTransition) as Record<string, unknown>
  const paddedWidth = Math.max(0, targetWidth + padding * 2)
  const paddedHeight = height + paddingY * 2

  if (!animating) {
    return h.clipPath.attr("id", clipPathId).children(
      h.rect.attrs({
        height: String(paddedHeight),
        width: String(paddedWidth),
        x: String(-padding),
        y: String(-paddingY)
      })
    )
  }

  const spec: ClipSpec = {
    mode,
    paddedWidth,
    padding,
    duration: typeof transition.duration === "number" ? transition.duration : 1.1,
    delay: typeof transition.delay === "number" ? transition.delay : 0,
    ease: (transition.ease as number[] | string | undefined) ?? [0.85, 0, 0.15, 1]
  }
  return h.clipPath.attr("id", clipPathId).children(
    h.rect
      .attrs({
        height: String(paddedHeight),
        width: String(mode === "conceal" ? paddedWidth : 0),
        x: String(-padding),
        y: String(-paddingY)
      })
      .key(`${mode}-${revealEpoch}`)
      .onMount(RevealClipMount({ spec: JSON.stringify(spec) }).pipe(Mount.map((m) => m as never)))
  )
}
