import type { Html } from "effect/ui/html"

import { OnboardingCircleIndicator } from "./ix-onboarding-stepper-circle"
import { OnboardingDotsIndicator } from "./ix-onboarding-stepper-dots"
import { OnboardingFractionIndicator } from "./ix-onboarding-stepper-fraction"
import { OnboardingNumbersIndicator } from "./ix-onboarding-stepper-numbers"
import { OnboardingPathIndicator } from "./ix-onboarding-stepper-path"
import { OnboardingRailIndicator } from "./ix-onboarding-stepper-rail"
import { OnboardingSegmentsIndicator } from "./ix-onboarding-stepper-segments"
import { OnboardingUnderlineIndicator } from "./ix-onboarding-stepper-underline"
import { OnboardingVerticalIndicator } from "./ix-onboarding-stepper-vertical"
import { resolveOnboardingLabelMode } from "./ix-onboarding-stepper-types"
import type {
  OnboardingIndicatorProps,
  OnboardingProgressStyle,
} from "./ix-onboarding-stepper-types"

/** Selects one of the supported progress shapes for an onboarding flow. */
export function OnboardingProgressIndicator<M>(
  h: Html.H<M>,
  { style, ...props }: OnboardingIndicatorProps & { style: OnboardingProgressStyle },
) {
  const labels = resolveOnboardingLabelMode(style, props.labelMode)
  const indicatorProps = { ...props, labelMode: labels }

  return h.div
    .attr("data-testid", "onboarding-progress")
    .attr("data-label-mode", labels)
    .children(
      h.p
        .class("mb-2 text-xs font-medium tabular-nums text-muted-foreground")
        .children(`Step ${props.index + 1} of ${props.steps.length}`),
      h.div
        .attr("aria-hidden", "true")
        .children(...keyed(style, indicator(h, style, indicatorProps))),
    )
}

// Each shape is its own slot, as separate conditionals are in React: a new
// style replaces the old nodes rather than patching them.
const keyed = (style: string, nodes: ReadonlyArray<any>) =>
  nodes.map((node, position) => (node === null ? null : node.key(`${style}-${position}`)))

const indicator = <M>(h: Html.H<M>, style: OnboardingProgressStyle, props: OnboardingIndicatorProps): ReadonlyArray<any> => {
  switch (style) {
    case "dots":
      return OnboardingDotsIndicator(h, props)
    case "segments":
      return OnboardingSegmentsIndicator(h, props)
    case "numbers":
      return OnboardingNumbersIndicator(h, props)
    case "rail":
      return OnboardingRailIndicator(h, props)
    case "path":
      return [OnboardingPathIndicator(h, props)]
    case "fraction":
      return [OnboardingFractionIndicator(h, props)]
    case "circle":
      return [OnboardingCircleIndicator(h, props)]
    case "vertical":
      return [OnboardingVerticalIndicator(h, props)]
    case "underline":
      return [OnboardingUnderlineIndicator(h, props)]
  }
}
