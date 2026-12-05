/**
 * Y-domain tween helpers (`useAnimatedYDomains`).
 *
 * The React hook keeps the animated domains in state and tweens them in
 * effects. The time-series shell does the same in its model (`yShown`,
 * `yFrom`, `yAck`) and its clock mount, so a chart built on the shell needs
 * nothing from here. These are the pure pieces, for a chart that keeps its own
 * domain state: `lerpDomain` and `animateYDomains` (the tween itself).
 */
import { animate } from "motion"
import { reducedMotion } from "@/lib/motion"
import { LINE_LOADING_PULSE_EASE } from "./line-loading-timing"
import { domainsEqual, shouldTweenYDomain, type YDomain } from "./y-domain-utils"

export function lerpDomain(from: YDomain, to: YDomain, progress: number): YDomain {
  return [from[0] + (to[0] - from[0]) * progress, from[1] + (to[1] - from[1]) * progress]
}

/**
 * Tweens y-domains from `from` to `destination` over `durationMs`, calling
 * `onFrame` with each frame's domains and `onSettled` at the end. Snaps (one
 * `onFrame` with the destination, then `onSettled`) when nothing needs a
 * tween, when `enabled` is false or under reduced motion. Returns a stop
 * function.
 */
export function animateYDomains(options: {
  readonly from: Record<string, YDomain>
  readonly destination: Record<string, YDomain>
  readonly durationMs: number
  readonly enabled: boolean
  readonly onFrame: (domains: Record<string, YDomain>) => void
  readonly onSettled?: (() => void) | undefined
}): () => void {
  const { from, destination, durationMs, enabled, onFrame, onSettled } = options
  if (domainsEqual(from, destination)) {
    onSettled?.()
    return () => undefined
  }
  const axisIds = Object.keys(destination)
  const needsTween = axisIds.some((axisId) => {
    const start = from[axisId] ?? destination[axisId] ?? ([0, 100] as YDomain)
    return shouldTweenYDomain(start, destination[axisId] ?? start)
  })
  if (!enabled || reducedMotion() || !needsTween) {
    onFrame(destination)
    onSettled?.()
    return () => undefined
  }
  const controls = animate(0, 1, {
    duration: durationMs / 1000,
    ease: [...LINE_LOADING_PULSE_EASE],
    onUpdate: (progress: number) => {
      const next: Record<string, YDomain> = {}
      for (const axisId of axisIds) {
        const start = from[axisId] ?? destination[axisId] ?? ([0, 100] as YDomain)
        const to = destination[axisId] ?? start
        next[axisId] = shouldTweenYDomain(start, to) ? lerpDomain(start, to, progress) : to
      }
      onFrame(next)
    },
    onComplete: () => {
      onFrame(destination)
      onSettled?.()
    }
  } as never)
  return () => controls.stop()
}
