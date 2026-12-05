import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { animate } from "./chart-motion"
import type { AnyH } from "./chart-context"

/**
 * Highlight band painted across the text. The gradient is 3x the text width
 * with the band in its middle third, so at either end of the sweep the visible
 * window is solid `--color` and the band enters/leaves fully off-text.
 */
const SHIMMER_GRADIENT =
  "linear-gradient(90deg, var(--color) 0%, var(--color) 40%, var(--shimmering-color) 50%, var(--color) 60%, var(--color) 100%)"
const SHIMMER_BG_SIZE = "300% 100%"
/** Band off the right edge -> band off the left edge (left-to-right sweep). */
const SWEEP_FROM = "100% 0%"
const SWEEP_TO = "0% 0%"

/**
 * `<motion.span animate={{ backgroundPosition: [from, to] }}>` looping
 * forever, or settling to the end position when stopped.
 */
const ShimmerMount = Mount.make(
  "ChartShimmeringText",
  { args: { duration: Schema.Number, stopped: Schema.Boolean } },
  (node: HTMLElement, { duration, stopped }, changes) =>
    Effect.gen(function*() {
      let controls: { stop(): void } | undefined
      const run = (isStopped: boolean, seconds: number) => {
        controls?.stop()
        controls = isStopped
          ? animate(node, { backgroundPosition: SWEEP_TO }, { duration: seconds * 0.5, ease: "easeOut" } as never)
          : animate(
              node,
              { backgroundPosition: [SWEEP_FROM, SWEEP_TO] },
              {
                duration: seconds,
                ease: "easeInOut",
                repeat: Number.POSITIVE_INFINITY,
                repeatType: "loop",
                repeatDelay: seconds * 0.4
              } as never
            )
      }
      run(stopped || reducedMotion(), duration)
      yield* Effect.addFinalizer(() => Effect.sync(() => controls?.stop()))
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => run(next.stopped || reducedMotion(), next.duration))
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

export interface ShimmeringTextOptions {
  /** The text to render with the shimmering effect. */
  text: string
  /** Duration in seconds for one shimmer sweep across the text. Default: 1.5 */
  duration?: number
  /** Pause the shimmer. Default: false */
  paused?: boolean
  isStopped?: boolean
  className?: string | undefined
}

export function ShimmeringText(h: AnyH, options: ShimmeringTextOptions) {
  const { text, duration = 1.5, isStopped = false, paused = false, className } = options
  const stopped = isStopped || paused || reducedMotion()
  return h.span
    .attr(
      "class",
      cn(
        "inline-block select-none whitespace-nowrap leading-none",
        "[--color:var(--muted-foreground)] [--shimmering-color:var(--foreground)]",
        className
      )
    )
    .attr(
      "style",
      `background-image:${SHIMMER_GRADIENT};background-size:${SHIMMER_BG_SIZE};background-repeat:no-repeat;background-clip:text;-webkit-background-clip:text;color:transparent;-webkit-text-fill-color:transparent;background-position:${SWEEP_FROM}`
    )
    .onMount(ShimmerMount({ duration, stopped }))
    .children(text)
}
