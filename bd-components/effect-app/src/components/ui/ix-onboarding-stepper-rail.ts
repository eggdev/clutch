import type { Html } from "effect/ui/html"

import { motion } from "@/lib/motion"
import { OnboardingStepLabels } from "./ix-onboarding-stepper-labels"
import { getOnboardingStepState } from "./ix-onboarding-stepper-types"
import type { OnboardingIndicatorProps } from "./ix-onboarding-stepper-types"

/** Renders a connected horizontal rail with nodes for every step. */
export function OnboardingRailIndicator<M>(
  h: Html.H<M>,
  { steps, index, labelMode, transition }: OnboardingIndicatorProps,
) {
  const progress = steps.length > 1 ? index / (steps.length - 1) : 1

  return [
    h.div
      .attr("data-progress-style", "rail")
      .class("relative flex h-12 items-center justify-between px-2")
      .children(
        h.span
          .class("absolute inset-x-2 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-muted")
          .children(
            h.span
              .class("block h-full origin-left rounded-full bg-primary")
              .onMount(motion({ initial: false, animate: { scaleX: progress }, transition })),
          ),
        steps.map((step, stepIndex) => {
          const state = getOnboardingStepState(stepIndex, index)
          return h.span
            .key(step.id)
            .attr("data-step-state", state)
            .class(
              `relative z-10 rounded-full border-2 border-card ${
                state === "current"
                  ? "size-4 bg-primary ring-4 ring-primary/15"
                  : state === "completed"
                    ? "size-3 bg-primary"
                    : "size-3 bg-muted"
              }`,
            )
        }),
      ),
    OnboardingStepLabels(h, { steps, index, mode: labelMode }),
  ]
}
