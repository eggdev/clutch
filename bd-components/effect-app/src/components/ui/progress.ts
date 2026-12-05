import type { Html } from "effect/ui/html"

import { firstStyle, motion, springStateChange } from "@/lib/motion"
import { cn } from "@/lib/utils"

// Progress: reproduces Radix's `Progress` markup. The root is a
// `role="progressbar"`; the indicator is the motion `div` that Radix's
// `Progress.Indicator asChild` merges onto. `value` null means indeterminate.

export interface ProgressOptions {
  readonly value?: number | null | undefined
  readonly max?: number | undefined
  readonly className?: string | undefined
}

const Progress = <M>(h: Html.H<M>, options: ProgressOptions = {}) => {
  const value = options.value ?? null
  const max = options.max ?? 100
  const state = value === null ? "indeterminate" : value === max ? "complete" : "loading"
  const dataValue = value === null ? undefined : String(value)
  const indicator = {
    initial: false as const,
    animate: { x: `-${100 - (value ?? 0)}%` },
    transition: springStateChange
  }
  return h.div
    .attr("class", cn("relative h-4 w-full overflow-hidden rounded-full bg-secondary", options.className))
    .attr("role", "progressbar")
    .attr("aria-valuemax", String(max))
    .attr("aria-valuemin", "0")
    .attr("aria-valuenow", dataValue)
    .attr("data-state", state)
    .attr("data-value", dataValue)
    .attr("data-max", String(max))
    .children(
      h.div
        .attr("class", "h-full w-full flex-1 bg-primary")
        .attr("data-state", state)
        .attr("data-value", dataValue)
        .attr("data-max", String(max))
        .style(firstStyle(indicator))
        .onMount(motion(indicator))
    )
}

export { Progress }
