/**
 * Private helper of the radar children: `<motion.x initial={...} animate={...} transition={...}>`
 * for an element that enters. The element's first paint is the `initial`
 * target (render it with the anchor); the mount writes `initial` and animates
 * to `animate`, and a later `animate` animates from where the element is.
 */
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { MotionTargets, type MotionTarget, type MotionTransitions } from "./radial-motion"

export interface RadarEnterSpec {
  readonly initial: MotionTarget
  readonly animate: MotionTarget
  readonly transition: MotionTransitions
}

export const RadarEnterMount = Mount.make(
  "RadarEnter",
  { args: { spec: Schema.String } },
  (node: unknown, { spec }, changes) =>
    Effect.gen(function*() {
      let s = JSON.parse(spec) as RadarEnterSpec
      const targets = new MotionTargets(node as Element, { styleOpacity: true })
      targets.seed(s.initial)
      targets.to(s.animate, s.transition)
      yield* Effect.addFinalizer(() => Effect.sync(() => targets.stop()))
      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          s = JSON.parse(next) as RadarEnterSpec
          targets.to(s.animate, s.transition)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/** The mount for `spec` (JSON on the wire). */
export const radarEnter = (spec: RadarEnterSpec) => RadarEnterMount({ spec: JSON.stringify(spec) })
