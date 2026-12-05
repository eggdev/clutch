import type { Html } from "effect/ui/html"

import { Button } from "./button"
import type { OnboardingStepperStep } from "./ix-onboarding-stepper-types"

type ButtonBuilder<M> = ReturnType<typeof Button<M>>

/**
 * Exposes reached-step navigation without crowding the visual indicator.
 *
 * `decorate` puts the host's `click` and `keydown` handlers on a reached
 * step's button (the original's `onSelect` and `onKeyDown`); `list` is the
 * list's own part, such as the one that hands focus to the current button.
 */
export function OnboardingStepNavigation<M>(
  h: Html.H<M>,
  {
    steps,
    index,
    furthest,
    label,
    decorate,
    list = (b) => b,
  }: {
    steps: ReadonlyArray<OnboardingStepperStep>
    index: number
    furthest: number
    label: string
    decorate: (button: ButtonBuilder<M>, stepIndex: number) => ButtonBuilder<M>
    list?: (ol: ReturnType<Html.H<M>["ol"]["class"]>) => ReturnType<Html.H<M>["ol"]["class"]>
  },
) {
  return h.nav
    .attr("aria-label", label)
    .class(
      "sr-only focus-within:not-sr-only focus-within:mb-3 focus-within:block focus-within:rounded-lg focus-within:border focus-within:border-border focus-within:bg-background focus-within:p-2",
    )
    .children(
      list(h.ol.class("flex list-none flex-wrap gap-2 p-0")).children(
        steps.map((step, stepIndex) =>
          h.li.key(step.id).children(
            stepIndex <= furthest
              ? decorate(
                Button(h, { className: "min-h-11 bg-background px-3 text-sm text-foreground shadow-none" })
                  .attr("data-current", stepIndex === index ? "true" : undefined)
                  .attr("tabindex", stepIndex === index ? "0" : "-1")
                  .attr("aria-current", stepIndex === index ? "step" : undefined)
                  .attr("aria-label", `Step ${stepIndex + 1} of ${steps.length}: ${step.label}`),
                stepIndex,
              ).children(step.label)
              : h.span
                .class("flex min-h-11 items-center px-3 text-sm text-muted-foreground")
                .children(step.label),
          ),
        ),
      ),
    )
}
