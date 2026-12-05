import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { OnboardingProgressIndicator } from "@/components/ui/ix-onboarding-stepper-progress"
import {
  DEFAULT_ONBOARDING_MOTION,
  getOnboardingTransition,
} from "@/components/ui/ix-onboarding-stepper-types"
import type { OnboardingProgressStyle } from "@/components/ui/ix-onboarding-stepper-types"
import { demoSteps } from "@/components/ui/_stepper-demo"

const styles: ReadonlyArray<OnboardingProgressStyle> = [
  "dots",
  "segments",
  "numbers",
  "rail",
  "path",
  "fraction",
  "circle",
  "vertical",
  "underline",
]

const Message = UiSchema.TaggedEnum({
  Went: { index: Schema.Number },
  PickedStyle: { style: Schema.String },
})

export default Html.component({
  name: "OnboardingProgressIndicatorDemo",
  model: Schema.Struct({ index: Schema.Number, style: Schema.String }),
  message: Message,
}).make({
  init: () => ({ index: 0, style: "segments" }),
  update: {
    Went: ($, { index }) => $.evolve({ index }),
    PickedStyle: ($, { style }) => $.evolve({ style }),
  },
  view: (h, model) => {
    const transition = getOnboardingTransition(false, DEFAULT_ONBOARDING_MOTION)
    return h.div.class("w-[420px] rounded-2xl border border-border bg-card p-5").children(
      OnboardingProgressIndicator(h, {
        style: model.style as OnboardingProgressStyle,
        steps: demoSteps,
        index: model.index,
        labelMode: "all",
        transition,
      }),
      h.div.class("mt-4 flex gap-2").children(
        Button(h, { variant: "outline", size: "sm" })
          .on("click", Message.Went({ index: Math.max(0, model.index - 1) }))
          .children("Back"),
        Button(h, { variant: "outline", size: "sm" })
          .on("click", Message.Went({ index: Math.min(demoSteps.length - 1, model.index + 1) }))
          .children("Next"),
      ),
      h.div.class("mt-3 flex flex-wrap gap-2").children(
        styles.map((style) =>
          Button(h, { variant: model.style === style ? "default" : "outline", size: "sm" })
            .key(style)
            .on("click", Message.PickedStyle({ style }))
            .children(style),
        ),
      ),
    )
  },
})
