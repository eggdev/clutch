import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { OnboardingStepNavigation } from "@/components/ui/ix-onboarding-stepper-navigation"
import { demoSteps } from "@/components/ui/_stepper-demo"

const Message = UiSchema.TaggedEnum({ Went: { index: Schema.Number } })

const FURTHEST = 2

export default Html.component({
  name: "OnboardingStepNavigationDemo",
  model: Schema.Struct({ index: Schema.Number }),
  message: Message,
}).make({
  init: () => ({ index: 0 }),
  update: { Went: ($, { index }) => $.evolve({ index }) },
  view: (h, model) =>
    h.div.class("w-[420px] rounded-2xl border border-border bg-card p-5").children(
      OnboardingStepNavigation(h, {
        steps: demoSteps,
        index: model.index,
        furthest: FURTHEST,
        label: "Onboarding progress",
        decorate: (button, stepIndex) =>
          button
            .on("click", Message.Went({ index: stepIndex }))
            .on(
              "keydown",
              ({ key }) =>
                key === "ArrowRight"
                  ? Message.Went({ index: Math.min(FURTHEST, model.index + 1) })
                  : key === "ArrowLeft"
                  ? Message.Went({ index: Math.max(0, model.index - 1) })
                  : undefined,
              { preventDefault: true },
            ),
      }),
      h.p.class("text-sm text-muted-foreground").children(`Current: ${demoSteps[model.index]?.label}`),
    ),
})
