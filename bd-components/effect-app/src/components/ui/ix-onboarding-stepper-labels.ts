import type { Html } from "effect/ui/html"

import {
  getOnboardingLabelTone,
  getOnboardingStepState,
  isOnboardingLabelVisible,
} from "./ix-onboarding-stepper-types"
import type {
  OnboardingLabelMode,
  OnboardingStepperStep,
} from "./ix-onboarding-stepper-types"

/** Renders labels beneath a horizontal progress indicator. */
export function OnboardingStepLabels<M>(
  h: Html.H<M>,
  {
    steps,
    index,
    mode,
  }: {
    steps: ReadonlyArray<OnboardingStepperStep>
    index: number
    mode: OnboardingLabelMode
  },
) {
  if (mode === "none") return null

  if (mode === "current") {
    return h.p
      .class("mt-2 text-center text-sm font-semibold text-primary")
      .children(steps[index]?.label ?? null)
  }

  return h.ol
    .class("mt-2 grid list-none gap-2 p-0")
    .style({ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` })
    .children(
      steps.map((step, stepIndex) => {
        const current = stepIndex === index
        const state = getOnboardingStepState(stepIndex, index)
        if (!isOnboardingLabelVisible(mode, current)) return null

        return h.li
          .key(step.id)
          .attr("data-step-state", state)
          .class(`min-w-0 text-center text-xs ${getOnboardingLabelTone(state)}`)
          .children(h.span.class("block truncate").children(step.label))
      }),
    )
}
