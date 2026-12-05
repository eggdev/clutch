"use client"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { OnboardingFractionIndicator } from "@/components/ui/ix-onboarding-stepper-fraction"
import { DEFAULT_ONBOARDING_MOTION, getOnboardingTransition } from "@/components/ui/ix-onboarding-stepper-types"

const steps = [
  { id: "account", label: "Account", title: "Account" },
  { id: "profile", label: "Profile", title: "Profile" },
  { id: "team", label: "Team", title: "Team" },
  { id: "billing", label: "Billing", title: "Billing" },
  { id: "launch", label: "Launch", title: "Launch" },
]

export default function Demo() {
  const [index, setIndex] = useState(0)
  const transition = getOnboardingTransition(false, DEFAULT_ONBOARDING_MOTION)
  return (
    <div className="w-[420px] rounded-2xl border border-border bg-card p-5">
      <OnboardingFractionIndicator steps={steps} index={index} labelMode="current" transition={transition} />
      <div className="mt-4 flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setIndex(Math.max(0, index - 1))}>Back</Button>
        <Button variant="outline" size="sm" onClick={() => setIndex(Math.min(steps.length - 1, index + 1))}>Next</Button>
        <Button variant="outline" size="sm" onClick={() => setIndex(steps.length - 1)}>Last</Button>
      </div>
    </div>
  )
}
