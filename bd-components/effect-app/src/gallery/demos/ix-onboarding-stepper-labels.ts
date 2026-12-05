import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { OnboardingStepLabels } from "@/components/ui/ix-onboarding-stepper-labels"
import { demoSteps } from "@/components/ui/_stepper-demo"

const Message = UiSchema.TaggedEnum({ Went: { index: Schema.Number } })

export default Html.component({
  name: "OnboardingStepLabelsDemo",
  model: Schema.Struct({ index: Schema.Number }),
  message: Message,
}).make({
  init: () => ({ index: 1 }),
  update: { Went: ($, { index }) => $.evolve({ index }) },
  view: (h, model) =>
    h.div.class("w-[420px] rounded-2xl border border-border bg-card p-5").children(
      h.div.key("none").children(OnboardingStepLabels(h, { steps: demoSteps, index: model.index, mode: "none" })),
      h.div.key("current").children(OnboardingStepLabels(h, { steps: demoSteps, index: model.index, mode: "current" })),
      h.div.key("all").children(OnboardingStepLabels(h, { steps: demoSteps, index: model.index, mode: "all" })),
      h.div.class("mt-4 flex gap-2").children(
        Button(h, { variant: "outline", size: "sm" })
          .on("click", Message.Went({ index: Math.max(0, model.index - 1) }))
          .children("Back"),
        Button(h, { variant: "outline", size: "sm" })
          .on("click", Message.Went({ index: Math.min(demoSteps.length - 1, model.index + 1) }))
          .children("Next"),
        Button(h, { variant: "outline", size: "sm" })
          .on("click", Message.Went({ index: demoSteps.length - 1 }))
          .children("Last"),
      ),
    ),
})
