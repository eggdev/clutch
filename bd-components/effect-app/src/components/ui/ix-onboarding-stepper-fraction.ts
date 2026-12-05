import type { Html } from "effect/ui/html"

import { motion } from "@/lib/motion"
import { OnboardingStepLabels } from "./ix-onboarding-stepper-labels"
import type { OnboardingIndicatorProps } from "./ix-onboarding-stepper-types"

/** Renders a numeric fraction with a continuous progress bar. */
export function OnboardingFractionIndicator<M>(
  h: Html.H<M>,
  { steps, index, labelMode, transition }: OnboardingIndicatorProps,
) {
  const progress = (index + 1) / steps.length

  return h.div
    .attr("data-progress-style", "fraction")
    .class("grid gap-3 py-2")
    .children(
      h.div.class("flex items-baseline justify-between tabular-nums").children(
        h.span
          .class("text-2xl font-semibold text-foreground")
          .children(String(index + 1).padStart(2, "0")),
        h.span
          .class("text-xs text-muted-foreground")
          .children(`of ${String(steps.length).padStart(2, "0")}`),
      ),
      h.div.class("h-1.5 overflow-hidden rounded-full bg-muted").children(
        h.span
          .class("block h-full origin-left rounded-full bg-primary")
          .onMount(motion({ initial: false, animate: { scaleX: progress }, transition })),
      ),
      OnboardingStepLabels(h, { steps, index, mode: labelMode }),
    )
}
