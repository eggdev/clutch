import type { Html } from "effect/ui/html"

import { motion } from "@/lib/motion"
import type { OnboardingIndicatorProps } from "./ix-onboarding-stepper-types"

/** Renders a circular count aligned to the left of its current label. */
export function OnboardingCircleIndicator<M>(
  h: Html.H<M>,
  { steps, index, labelMode, transition }: OnboardingIndicatorProps,
) {
  const progress = (index + 1) / steps.length
  const circle = { cx: "28", cy: "28", r: "23", fill: "none", stroke: "currentColor" }

  return h.div
    .attr("data-progress-style", "circle")
    .class("flex items-center gap-3 py-2")
    .children(
      h.div.class("relative size-14 shrink-0").children(
        h.svg.attrs({ viewBox: "0 0 56 56" }).class("size-14 -rotate-90 text-primary").children(
          h.circle.attrs({ ...circle, "stroke-opacity": "0.12", "stroke-width": "5" }),
          h.circle
            .attrs({ ...circle, "stroke-width": "5", "stroke-linecap": "round" })
            .onMount(motion({ initial: false, animate: { pathLength: progress }, transition })),
        ),
        h.span
          .class("absolute inset-0 grid place-items-center text-xs font-semibold tabular-nums text-foreground")
          .children(`${index + 1}/${steps.length}`),
      ),
      labelMode === "none"
        ? null
        : h.span.class("text-sm font-semibold text-foreground").children(steps[index]?.label ?? null),
    )
}
