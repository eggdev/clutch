import type { Html } from "effect/ui/html"

import { layoutSizeMount } from "./_motion-steps"
import { OnboardingStepLabels } from "./ix-onboarding-stepper-labels"
import { getOnboardingStepState } from "./ix-onboarding-stepper-types"
import type { OnboardingIndicatorProps } from "./ix-onboarding-stepper-types"

/** Renders compact dots whose current step morphs into a short bar. */
export function OnboardingDotsIndicator<M>(
  h: Html.H<M>,
  { steps, index, labelMode, transition }: OnboardingIndicatorProps,
) {
  return [
    h.div
      .attr("data-progress-style", "dots")
      .class("flex h-8 items-center justify-center gap-1")
      .children(
        steps.map((step, stepIndex) => {
          const state = getOnboardingStepState(stepIndex, index)
          return h.span
            .key(step.id)
            .attr("data-progress-step", String(stepIndex))
            .attr("data-step-state", state)
            .class(
              `block h-2 rounded-full ${
                state === "current"
                  ? "w-6 bg-primary"
                  : state === "completed"
                    ? "w-2 bg-primary"
                    : "w-2 bg-muted"
              }`,
            )
            .onMount(layoutSizeMount(state, transition))
        }),
      ),
    OnboardingStepLabels(h, { steps, index, mode: labelMode }),
  ]
}
