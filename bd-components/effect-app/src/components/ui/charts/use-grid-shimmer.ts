import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { reducedMotion } from "@/lib/motion"
import { tween } from "./chart-motion"
import { LINE_LOADING_LOOP_PAUSE_MS, LINE_LOADING_PULSE_CYCLE_S, LINE_LOADING_PULSE_EASE } from "./line-loading-timing"

export interface GridShimmerOptions {
  innerWidth: number
  shimmer: boolean
  shimmerLength: number
  shimmerSpeed: number
  shimmerSync: boolean
  /** When false, shimmer animation is paused (e.g. during exit transition). */
  active: boolean
  /** Run a single synced sweep (loading -> ready handoff). */
  oneShot?: boolean
}

/** Whether the shimmer band shows (`useGridShimmer().shimmerEnabled`). */
export const gridShimmerEnabled = (options: Pick<GridShimmerOptions, "active" | "shimmer" | "innerWidth">) =>
  options.active && options.shimmer && !reducedMotion() && options.innerWidth > 0

/** First `gradientTransform` of the band: progress 0. */
export const gridShimmerTransformAt = (progress: number, shimmerLength: number, innerWidth: number) =>
  `translate(${-shimmerLength + progress * (innerWidth + shimmerLength * 2)}, 0)`

/**
 * Drives the shimmer gradient's `gradientTransform` (`useGridShimmer`): the
 * band sweeps left to right, looping (with a pause between loops when
 * `sync`), or once when `oneShot`.
 */
export const GridShimmerMount = Mount.make(
  "ChartGridShimmer",
  {
    args: {
      innerWidth: Schema.Number,
      shimmerLength: Schema.Number,
      shimmerSpeed: Schema.Number,
      sync: Schema.Boolean,
      oneShot: Schema.Boolean
    }
  },
  (node: Element, args) =>
    Effect.gen(function*() {
      const { innerWidth, shimmerLength, shimmerSpeed, sync, oneShot } = args
      const cycleS = LINE_LOADING_PULSE_CYCLE_S / Math.max(shimmerSpeed, 0.1)
      const write = (progress: number) =>
        node.setAttribute("gradientTransform", gridShimmerTransformAt(progress, shimmerLength, innerWidth))
      let cancelled = false
      let timeout: ReturnType<typeof setTimeout> | undefined
      let controls: { stop(): void } | undefined

      const runSyncedCycle = () => {
        if (cancelled) return
        write(0)
        controls = tween({
          duration: cycleS,
          ease: LINE_LOADING_PULSE_EASE,
          onUpdate: write,
          onComplete: () => {
            if (cancelled) return
            timeout = setTimeout(runSyncedCycle, LINE_LOADING_LOOP_PAUSE_MS)
          }
        })
      }

      if (sync && oneShot) {
        write(0)
        controls = tween({ duration: cycleS / 2, ease: LINE_LOADING_PULSE_EASE, onUpdate: write })
      } else if (sync) {
        runSyncedCycle()
      } else {
        write(0)
        controls = tween({ duration: cycleS, ease: LINE_LOADING_PULSE_EASE, repeat: Number.POSITIVE_INFINITY, onUpdate: write })
      }

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          cancelled = true
          controls?.stop()
          if (timeout !== undefined) clearTimeout(timeout)
        })
      )
      yield* Effect.never
      return Component.noop
    }).pipe(Effect.scoped)
)
void Stream
