"use client"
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

export default function Demo() {
  return (
    <div className="flex w-[600px] flex-col gap-3 font-mono text-xs">
      <p>{`clamp: ${[-3, 0, 2.9, 9].map((value) => clampOnboardingIndex(value, 5)).join(",")} ${clampOnboardingIndex(1, 0)}`}</p>
      <p>{`states: ${[0, 1, 2].map((step) => getOnboardingStepState(step, 1)).join(",")}`}</p>
      <p>{`tones: ${(["completed", "current", "upcoming"] as const).map((state) => getOnboardingLabelTone(state)).join(" | ")}`}</p>
      <p>{`visible: ${modes.map((mode) => `${mode}=${isOnboardingLabelVisible(mode, true)}/${isOnboardingLabelVisible(mode, false)}`).join(" ")}`}</p>
      {styles.map((style) => (
        <p key={style}>{`${style}: ${modes.map((mode) => resolveOnboardingLabelMode(style, mode)).join(",")}`}</p>
      ))}
      <p>{`motion: ${JSON.stringify(DEFAULT_ONBOARDING_MOTION)}`}</p>
      <p>{`transition: ${JSON.stringify(getOnboardingTransition(false, DEFAULT_ONBOARDING_MOTION))}`}</p>
      <p>{`reduced: ${JSON.stringify(getOnboardingTransition(true, DEFAULT_ONBOARDING_MOTION))}`}</p>
    </div>
  )
}
