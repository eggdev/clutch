import type { Html } from "effect/ui/html"

import { motion } from "@/lib/motion"
import { OnboardingStepLabels } from "./ix-onboarding-stepper-labels"
import { getOnboardingStepState } from "./ix-onboarding-stepper-types"
import type { OnboardingIndicatorProps } from "./ix-onboarding-stepper-types"

/** Renders a segmented bar with distinct completed, current, and upcoming states. */
export function OnboardingSegmentsIndicator<M>(
  h: Html.H<M>,
  { steps, index, labelMode, transition }: OnboardingIndicatorProps,
) {
  return [
    h.div
      .attr("data-progress-style", "segments")
      .class("flex h-8 items-center gap-1.5")
      .children(
        steps.map((step, stepIndex) => {
          const state = getOnboardingStepState(stepIndex, index)
          return h.span
            .key(step.id)
            .attr("data-step-state", state)
            .class(
              `h-2 flex-1 overflow-hidden rounded-full ${
                state === "current"
                  ? "bg-muted ring-2 ring-primary/20 ring-offset-2 ring-offset-card"
                  : "bg-muted"
              }`,
            )
            .children(
              h.span
                .class(`block h-full origin-left rounded-full ${state === "completed" ? "bg-primary/65" : "bg-primary"}`)
                .onMount(
                  motion({ initial: false, animate: { scaleX: state === "upcoming" ? 0 : 1 }, transition }),
                ),
            )
        }),
      ),
    OnboardingStepLabels(h, { steps, index, mode: labelMode }),
  ]
}
