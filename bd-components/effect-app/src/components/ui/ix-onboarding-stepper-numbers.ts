import type { Html } from "effect/ui/html"

import { motion } from "@/lib/motion"
import { OnboardingStepLabels } from "./ix-onboarding-stepper-labels"
import { getOnboardingStepState } from "./ix-onboarding-stepper-types"
import type { OnboardingIndicatorProps } from "./ix-onboarding-stepper-types"

/** Renders numbered circles for each onboarding step. */
export function OnboardingNumbersIndicator<M>(
  h: Html.H<M>,
  { steps, index, labelMode, transition }: OnboardingIndicatorProps,
) {
  return [
    h.div
      .attr("data-progress-style", "numbers")
      .class("flex h-12 items-center gap-2")
      .children(
        steps.map((step, stepIndex) => {
          const state = getOnboardingStepState(stepIndex, index)
          return h.span
            .key(step.id)
            .class("grid flex-1 place-items-center")
            .children(
              h.span
                .attr("data-step-state", state)
                .class(
                  `grid size-8 place-items-center rounded-full text-xs font-semibold tabular-nums ${
                    state === "upcoming"
                      ? "bg-muted text-muted-foreground"
                      : state === "current"
                        ? "bg-primary text-primary-foreground ring-4 ring-primary/15"
                        : "bg-primary text-primary-foreground"
                  }`,
                )
                .onMount(
                  motion({ initial: false, animate: { scale: state === "current" ? 1.08 : 1 }, transition }),
                )
                .children(String(stepIndex + 1)),
            )
        }),
      ),
    OnboardingStepLabels(h, { steps, index, mode: labelMode }),
  ]
}
