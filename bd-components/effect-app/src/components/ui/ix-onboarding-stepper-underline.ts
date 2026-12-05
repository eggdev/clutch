import type { Html } from "effect/ui/html"

import { motion } from "@/lib/motion"
import {
  getOnboardingLabelTone,
  getOnboardingStepState,
} from "./ix-onboarding-stepper-types"
import type { OnboardingIndicatorProps } from "./ix-onboarding-stepper-types"

/** Renders an underline that moves only within its own stepper instance. */
export function OnboardingUnderlineIndicator<M>(
  h: Html.H<M>,
  { steps, index, labelMode, transition }: OnboardingIndicatorProps,
) {
  // React's useId: the underline slides only within this indicator.
  const activeUnderlineId = h.id("onboarding-underline")

  return h.div
    .attr("data-progress-style", "underline")
    .class("flex min-h-10 items-end justify-between gap-2")
    .children(
      steps.map((step, stepIndex) => {
        const current = stepIndex === index
        const state = getOnboardingStepState(stepIndex, index)
        const text =
          labelMode === "all" || (labelMode === "current" && current)
            ? step.label
            : String(stepIndex + 1)
        return h.span
          .key(step.id)
          .attr("data-step-state", state)
          .class(`relative min-w-6 pb-2 text-center text-xs ${getOnboardingLabelTone(state)}`)
          .children(
            text,
            current
              ? h.span
                .key("underline")
                .class("absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary")
                .onMount(motion({ layoutId: `${activeUnderlineId}-active`, transition }))
              : null,
          )
      }),
    )
}
