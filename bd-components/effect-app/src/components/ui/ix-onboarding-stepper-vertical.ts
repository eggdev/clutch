import type { Html } from "effect/ui/html"

import { motion } from "@/lib/motion"
import {
  getOnboardingLabelTone,
  getOnboardingStepState,
} from "./ix-onboarding-stepper-types"
import type { OnboardingIndicatorProps } from "./ix-onboarding-stepper-types"

/** Renders a vertical trail with all step labels and a connected active line. */
export function OnboardingVerticalIndicator<M>(
  h: Html.H<M>,
  { steps, index, transition }: OnboardingIndicatorProps,
) {
  const progress = steps.length > 1 ? index / (steps.length - 1) : 1

  return h.div
    .attr("data-progress-style", "vertical")
    .class("relative")
    .children(
      h.span.class("absolute bottom-3 left-1 top-3 w-px -translate-x-1/2 bg-border"),
      h.span
        .class("absolute bottom-3 left-1 top-3 w-px origin-top -translate-x-1/2 bg-primary")
        .onMount(motion({ initial: false, animate: { scaleY: progress }, transition })),
      h.ol.class("relative grid min-h-28 list-none gap-2 py-1").children(
        steps.map((step, stepIndex) => {
          const state = getOnboardingStepState(stepIndex, index)
          return h.li
            .key(step.id)
            .attr("data-step-state", state)
            .class("relative flex min-h-5 items-center gap-3 text-xs")
            .children(
              h.span.class(
                `relative z-10 rounded-full ring-card ${
                  state === "completed"
                    ? "size-2 bg-primary ring-2"
                    : state === "current"
                      ? "size-3 border-2 border-primary bg-card ring-2"
                      : "size-2 border border-muted-foreground/50 bg-muted ring-2"
                }`,
              ),
              h.span.class(getOnboardingLabelTone(state)).children(step.label),
            )
        }),
      ),
    )
}
