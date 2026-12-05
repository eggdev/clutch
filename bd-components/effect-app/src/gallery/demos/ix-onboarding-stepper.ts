import { OnboardingStepper } from "@/components/ui/ix-onboarding-stepper"
import { stateless } from "../demo.ts"

export default stateless("OnboardingStepperDemo", (h) =>
  h.div.class("w-[480px]").children(
    OnboardingStepper(h, {
      key: "main",
      progressStyle: "segments",
      labelMode: "all",
      onSkip: () => undefined,
      steps: [
        {
          id: "welcome",
          label: "Welcome",
          title: "Welcome aboard",
          description: "Tell us a little about how you plan to use the workspace.",
          content: h.p.class("text-sm text-muted-foreground").children("Pick the options that fit best."),
        },
        {
          id: "team",
          label: "Team",
          title: "Invite your team",
          description: "Collaborators can join now or later.",
          content: h.p.class("text-sm text-muted-foreground").children("You can add people from settings."),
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
      ],
    })
  )
)
