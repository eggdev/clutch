import type { Html } from "effect/ui/html"

import { motion, reducedMotion } from "@/lib/motion"
import type { Transition } from "@/lib/motion"

const FILL: Transition = { type: "spring", stiffness: 210, damping: 34, mass: 0.9 }
const CROSSFADE: Transition = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 }
const INSTANT: Transition = { duration: 0 }

export type ProgressBarOptions = {
  value: number | null
  max?: number
  label?: string
  pendingLabel?: string
  completeLabel?: string
  className?: string
  /** Tells two bars in one view apart (the `useId` of the label). */
  key?: string
}

export function ProgressBar<M>(
  h: Html.H<M>,
  {
    value,
    max = 100,
    label = "Progress",
    pendingLabel = "Working",
    completeLabel = "Complete",
    className = "",
    key,
  }: ProgressBarOptions,
) {
  const reduced = reducedMotion()
  const labelId = h.id("progress-label", key)

  const indeterminate = value === null
  const fraction = value === null || max <= 0 ? 0 : Math.min(1, Math.max(0, value / max))
  const percent = Math.round(fraction * 100)
  const complete = !indeterminate && fraction >= 1

  const track = h.div
    .attr("role", "progressbar")
    .attr("aria-labelledby", labelId)
    .attr("aria-valuemin", "0")
    .attr("aria-valuemax", String(max))
    .class("mt-2 rounded-sm bg-muted p-[0.125rem] shadow-inner")
  const measured = indeterminate
    ? track
    : track
      .attr("aria-valuenow", String(Math.round(fraction * max * 100) / 100))
      .attr("aria-valuetext", `${percent}%`)

  return h.div.attr("class", `w-full ${className}`).children(
    h.div.class("flex items-baseline justify-between gap-3").children(
      h.span
        .attr("id", labelId)
        .class("truncate text-[0.8125rem] font-medium text-foreground")
        .children(label),
      h.span
        .attr("aria-hidden", "true")
        .class("grid shrink-0 justify-items-end text-muted-foreground")
        .children(
          h.span
            .class("col-start-1 row-start-1 whitespace-nowrap text-[0.75rem] font-medium leading-5")
            .onMount(
              motion({ initial: false, animate: { opacity: indeterminate ? 1 : 0 }, transition: reduced ? INSTANT : CROSSFADE }),
            )
            .children(pendingLabel),
          h.span
            .class(
              "col-start-1 row-start-1 whitespace-nowrap font-mono text-[0.75rem] font-medium leading-5 tabular-nums",
            )
            .onMount(
              motion({ initial: false, animate: { opacity: indeterminate ? 0 : 1 }, transition: reduced ? INSTANT : CROSSFADE }),
            )
            .children(`${percent}%`),
        ),
    ),
    measured.children(
      h.div.class("relative h-[0.5rem] overflow-hidden rounded-[0.125rem]").children(
        h.span
          .attr("aria-hidden", "true")
          .class("absolute inset-0 block origin-left rounded-[0.125rem] bg-[var(--ring)]")
          .onMount(
            motion({
              initial: false,
              animate: { scaleX: indeterminate ? 0 : fraction },
              transition: reduced ? INSTANT : FILL,
            }),
          ),
        indeterminate && !reduced
          ? h.span
            .key("sweep")
            .attr("aria-hidden", "true")
            .class("absolute inset-y-0 left-0 block w-2/5 rounded-[0.125rem] bg-[var(--ring)]")
            .onMount(
              motion({
                initial: { x: "-100%", opacity: 0 },
                animate: { x: "250%", opacity: 1 },
                transition: {
                  x: { duration: 1.25, ease: "easeInOut", repeat: Infinity },
                  opacity: { duration: 0.18 },
                } as Transition,
              }),
            )
          : null,
      ),
    ),
    h.span
      .attr("aria-live", "polite")
      .class("sr-only")
      .children(complete ? completeLabel : indeterminate ? pendingLabel : ""),
  )
}
