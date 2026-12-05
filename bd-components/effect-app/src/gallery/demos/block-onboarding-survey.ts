import { OnboardingSurvey } from "@/components/blocks/onboarding-survey"
import { stateless } from "../demo.ts"

export default stateless("BlockOnboardingSurveyDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(OnboardingSurvey(h, { key: "onboarding-survey" } as any))
)
