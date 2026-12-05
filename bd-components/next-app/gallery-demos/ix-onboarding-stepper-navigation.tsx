"use client"
import { useRef, useState } from "react"
import type { KeyboardEvent } from "react"

import { OnboardingStepNavigation } from "@/components/ui/ix-onboarding-stepper-navigation"

const steps = [
  { id: "account", label: "Account", title: "Account" },
  { id: "profile", label: "Profile", title: "Profile" },
  { id: "team", label: "Team", title: "Team" },
  { id: "billing", label: "Billing", title: "Billing" },
  { id: "launch", label: "Launch", title: "Launch" },
]

const FURTHEST = 2

export default function Demo() {
  const [index, setIndex] = useState(0)
  const listRef = useRef<HTMLOListElement>(null)
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowRight") setIndex(Math.min(FURTHEST, index + 1))
    else if (event.key === "ArrowLeft") setIndex(Math.max(0, index - 1))
    else return
    event.preventDefault()
  }
  return (
    <div className="w-[420px] rounded-2xl border border-border bg-card p-5">
      <OnboardingStepNavigation
        steps={steps}
        index={index}
        furthest={FURTHEST}
        label="Onboarding progress"
        listRef={listRef}
        onKeyDown={onKeyDown}
        onSelect={setIndex}
      />
      <p className="text-sm text-muted-foreground">{`Current: ${steps[index]?.label}`}</p>
    </div>
  )
}
