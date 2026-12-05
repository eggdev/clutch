import {
  DEFAULT_ONBOARDING_MOTION,
  clampOnboardingIndex,
  getOnboardingLabelTone,
  getOnboardingStepState,
  getOnboardingTransition,
  isOnboardingLabelVisible,
  resolveOnboardingLabelMode,
} from "@/components/ui/ix-onboarding-stepper-types"
import type {
  OnboardingLabelMode,
  OnboardingProgressStyle,
} from "@/components/ui/ix-onboarding-stepper-types"
import { stateless } from "../demo.ts"

const styles: OnboardingProgressStyle[] = [
  "dots",
  "segments",
  "numbers",
  "rail",
  "path",
  "fraction",
  "circle",
  "vertical",
  "underline",
]
const modes: OnboardingLabelMode[] = ["none", "current", "all"]

export default stateless("OnboardingStepperTypesDemo", (h) =>
  h.div.class("flex w-[600px] flex-col gap-3 font-mono text-xs").children(
    h.p.children(`clamp: ${[-3, 0, 2.9, 9].map((value) => clampOnboardingIndex(value, 5)).join(",")} ${clampOnboardingIndex(1, 0)}`),
    h.p.children(`states: ${[0, 1, 2].map((step) => getOnboardingStepState(step, 1)).join(",")}`),
    h.p.children(`tones: ${(["completed", "current", "upcoming"] as const).map((state) => getOnboardingLabelTone(state)).join(" | ")}`),
    h.p.children(`visible: ${modes.map((mode) => `${mode}=${isOnboardingLabelVisible(mode, true)}/${isOnboardingLabelVisible(mode, false)}`).join(" ")}`),
    styles.map((style) =>
      h.p.key(style).children(`${style}: ${modes.map((mode) => resolveOnboardingLabelMode(style, mode)).join(",")}`)
    ),
    h.p.children(`motion: ${JSON.stringify(DEFAULT_ONBOARDING_MOTION)}`),
    h.p.children(`transition: ${JSON.stringify(getOnboardingTransition(false, DEFAULT_ONBOARDING_MOTION))}`),
    h.p.children(`reduced: ${JSON.stringify(getOnboardingTransition(true, DEFAULT_ONBOARDING_MOTION))}`)
  )
)
