/**
 * Private demo helper for the ix-onboarding-stepper-* indicators: an
 * indicator in a card with Back, Next and Last buttons.
 */
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "./button"
import {
  DEFAULT_ONBOARDING_MOTION,
  getOnboardingTransition,
} from "./ix-onboarding-stepper-types"
import type { OnboardingIndicatorProps, OnboardingLabelMode } from "./ix-onboarding-stepper-types"

export const demoSteps = [
  { id: "account", label: "Account", title: "Account" },
  { id: "profile", label: "Profile", title: "Profile" },
  { id: "team", label: "Team", title: "Team" },
  { id: "billing", label: "Billing", title: "Billing" },
  { id: "launch", label: "Launch", title: "Launch" },
]

const Message = UiSchema.TaggedEnum({ Went: { index: Schema.Number } })

export const indicatorDemo = (
  name: string,
  labelMode: OnboardingLabelMode,
  render: (h: Html.H<any>, props: OnboardingIndicatorProps) => any,
) =>
  Html.component({ name, model: Schema.Struct({ index: Schema.Number }), message: Message }).make({
    init: () => ({ index: 0 }),
    update: { Went: ($, { index }) => $.evolve({ index }) },
    view: (h, model) => {
      const transition = getOnboardingTransition(false, DEFAULT_ONBOARDING_MOTION)
      return h.div.class("w-[420px] rounded-2xl border border-border bg-card p-5").children(
        render(h, { steps: demoSteps, index: model.index, labelMode, transition }),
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
      )
    },
  })
