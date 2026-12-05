"use client"
import { Steps } from "@/components/ui/steps"

const steps = [
  { title: "Account", description: "Create a login" },
  { title: "Property", description: "Pick a building" },
  { title: "Lease", description: "Review terms" },
  { title: "Done" },
]

export default function Demo() {
  return (
    <div className="flex flex-col gap-10 w-[720px]">
      <Steps steps={steps} currentStep={1} />
      <Steps steps={steps.slice(0, 3)} currentStep={2} orientation="vertical" />
    </div>
  )
}
