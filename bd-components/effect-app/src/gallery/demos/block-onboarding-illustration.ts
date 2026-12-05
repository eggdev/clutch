import { OnboardingIllustration } from "@/components/blocks/onboarding-illustration"
import { stateless } from "../demo.ts"

export default stateless("BlockOnboardingIllustrationDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(OnboardingIllustration(h, { key: "onboarding-illustration" } as any))
)
