/**
 * Small motion helpers for the `ix-*` components of group C that
 * `@/lib/motion` does not cover.
 *
 * - `Spin`: an endless `rotate: 360` loop (`repeat: Infinity` does not survive
 *   the JSON spec `motion()` uses).
 * - `Tap`: `whileTap={{ y }}` that can switch off with a flag, and springs
 *   back when released (the `motion()` mount keeps no rest target for it).
 * - `pathLengthStyle` / `PathLength`: `motion.path` with `pathLength`.
 */
import { animate, press, type AnimationPlaybackControls, type DOMKeyframesDefinition } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"

import type { Transition } from "@/lib/motion"

// -----------------------------------------------------------------------------
// Spin
// -----------------------------------------------------------------------------

const SpinArgs = {
  /** Whether the loop runs. */
  on: Schema.Boolean,
  /** Seconds per turn. */
  duration: Schema.Number,
  /**
   * When `on` turns false: `true` stops and rests at 0 degrees (`animate={{
   * rotate: 0 }} transition={INSTANT}`), `false` leaves a running loop alone
   * (`animate={undefined}`).
   */
  reset: Schema.Boolean
}

/**
 * `<motion.svg animate={{ rotate: 360 }} transition={{ duration, ease:
 * "linear", repeat: Infinity }}>`. Put `transform-origin: 50% 50%` on the
 * element's style.
 */
export const Spin = Mount.make(
  "SmallSpin",
  { args: SpinArgs },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof Element)) return Component.noop
      let controls: AnimationPlaybackControls | undefined
      const apply = ({ on, duration, reset }: { readonly on: boolean; readonly duration: number; readonly reset: boolean }) => {
        if (on) {
          if (controls === undefined) {
            controls = animate(node, { rotate: 360 } as DOMKeyframesDefinition, {
              duration,
              ease: "linear",
              repeat: Infinity
            } as never)
          }
        } else if (reset && controls !== undefined) {
          controls.stop()
          controls = undefined
          animate(node, { rotate: 0 } as DOMKeyframesDefinition, { duration: 0 } as never)
        }
      }
      apply(args)
      yield* Effect.addFinalizer(() => Effect.sync(() => controls?.stop()))
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => apply(next)))
      return Component.noop
    }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// Tap
// -----------------------------------------------------------------------------

const TapArgs = {
  enabled: Schema.Boolean,
  y: Schema.Number,
  spec: Schema.String
}

/**
 * `whileTap={enabled ? { y } : undefined} transition={spec}`: press moves the
 * element by `y`, release springs it back to 0.
 */
export const Tap = Mount.make(
  "SmallTap",
  { args: TapArgs },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof Element)) return Component.noop
      let current = args
      const stop = press(node, () => {
        if (!current.enabled) return
        animate(node, { y: current.y } as DOMKeyframesDefinition, JSON.parse(current.spec) as never)
        return () => {
          animate(node, { y: 0 } as DOMKeyframesDefinition, JSON.parse(current.spec) as never)
        }
      })
      yield* Effect.addFinalizer(() => Effect.sync(stop))
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => {
        current = next
      }))
      return Component.noop
    }).pipe(Effect.scoped)
)

export const tap = (enabled: boolean, y: number, transition: Transition) =>
  Tap({ enabled, y, spec: JSON.stringify(transition) })

export const spin = (on: boolean, duration: number, reset: boolean) => Spin({ on, duration, reset })

// -----------------------------------------------------------------------------
// pathLength
// -----------------------------------------------------------------------------

/**
 * The attributes and style motion/react renders for `<motion.path
 * pathLength={value}>`: the path is normalised to length 1 and the dash
 * pattern shows `value` of it.
 */
export const pathLengthAttrs = (value: number): Record<string, string> => ({
  pathLength: "1",
  "stroke-dashoffset": "0px",
  "stroke-dasharray": `${value}px 1px`
})
