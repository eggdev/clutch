import { animate } from "motion"
import type { Transition } from "@/lib/motion"
import { DEFAULT_CHART_ENTER_TRANSITION } from "./animation"

/**
 * Drives 0 -> 1 enter progress with the studio motion transition (spring or
 * tween) after `delaySeconds` (`useMountProgress`). Call it from a mount (or
 * from code a mount owns): `onUpdate` receives each frame, the returned
 * function stops the animation. Run it again with a new `replayKey` to replay
 * (stop the previous one first).
 */
export function animateMountProgress(options: {
  readonly enterTransition: Transition | undefined
  readonly delaySeconds: number
  readonly onUpdate: (progress: number) => void
  readonly onComplete?: (() => void) | undefined
}): () => void {
  options.onUpdate(0)
  const controls = animate(0, 1, {
    ...(options.enterTransition ?? DEFAULT_CHART_ENTER_TRANSITION),
    delay: options.delaySeconds,
    onUpdate: options.onUpdate,
    ...(options.onComplete === undefined ? {} : { onComplete: options.onComplete })
  } as never)
  return () => controls.stop()
}
