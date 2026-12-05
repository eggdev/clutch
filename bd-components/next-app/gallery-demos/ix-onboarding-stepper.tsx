"use client"
import { OnboardingStepper } from "@/components/ui/ix-onboarding-stepper"

export default function Demo() {
  return (
    <div className="w-[480px]">
      <OnboardingStepper
        progressStyle="segments"
        labelMode="all"
        onSkip={() => undefined}
        steps={[
          {
            id: "welcome",
            label: "Welcome",
            title: "Welcome aboard",
            description: "Tell us a little about how you plan to use the workspace.",
            content: <p className="text-sm text-muted-foreground">Pick the options that fit best.</p>,
          },
          {
            id: "team",
            label: "Team",
            title: "Invite your team",
            description: "Collaborators can join now or later.",
            content: <p className="text-sm text-muted-foreground">You can add people from settings.</p>,
          },
          {
            id: "tools",
            label: "Tools",
            title: "Connect your tools",
            description: "Link the services you already use.",
          },
          {
            id: "launch",
            label: "Launch",
            title: "Ready to launch",
            description: "Review your choices and finish setup.",
          },
        ]}
      />
    </div>
  )
}
