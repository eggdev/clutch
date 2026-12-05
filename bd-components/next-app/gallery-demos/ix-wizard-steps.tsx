"use client"
import { useState } from "react"
import { WizardSteps } from "@/components/ui/ix-wizard-steps"

export default function Demo() {
  const [complete, setComplete] = useState(false)
  return (
    <div className="w-[420px]">
      <WizardSteps
        complete={complete}
        onComplete={() => setComplete(true)}
        steps={[
          { id: "account", label: "Account", content: <p>Create your account with a work email.</p> },
          { id: "profile", label: "Profile", content: <p>Add your name and a photo.</p> },
          { id: "team", label: "Team", content: <p>Invite the people you work with.</p> },
          { id: "launch", label: "Launch", content: <p>Review everything and finish.</p> },
        ]}
      />
    </div>
  )
}
