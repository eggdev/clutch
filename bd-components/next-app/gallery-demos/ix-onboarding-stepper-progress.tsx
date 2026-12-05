"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { OnboardingProgressIndicator } from "@/components/ui/ix-onboarding-stepper-progress"
import {
  DEFAULT_ONBOARDING_MOTION,
  getOnboardingTransition,
} from "@/components/ui/ix-onboarding-stepper-types"
import type { OnboardingProgressStyle } from "@/components/ui/ix-onboarding-stepper-types"

const steps = [
  { id: "account", label: "Account", title: "Account" },
  { id: "profile", label: "Profile", title: "Profile" },
  { id: "team", label: "Team", title: "Team" },
  { id: "billing", label: "Billing", title: "Billing" },
  { id: "launch", label: "Launch", title: "Launch" },
]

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

export default function Demo() {
  const [index, setIndex] = useState(0)
  const [style, setStyle] = useState<OnboardingProgressStyle>("segments")
  const transition = getOnboardingTransition(false, DEFAULT_ONBOARDING_MOTION)
  return (
    <div className="w-[420px] rounded-2xl border border-border bg-card p-5">
      <OnboardingProgressIndicator
        style={style}
        steps={steps}
        index={index}
        labelMode="all"
        transition={transition}
      />
      <div className="mt-4 flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setIndex(Math.max(0, index - 1))}>Back</Button>
        <Button variant="outline" size="sm" onClick={() => setIndex(Math.min(steps.length - 1, index + 1))}>Next</Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {styles.map((candidate) => (
          <Button
            key={candidate}
            variant={style === candidate ? "default" : "outline"}
            size="sm"
            onClick={() => setStyle(candidate)}
          >
            {candidate}
          </Button>
        ))}
      </div>
    </div>
  )
}
