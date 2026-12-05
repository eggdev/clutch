import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { WizardSteps } from "@/components/ui/ix-wizard-steps"

const Message = UiSchema.TaggedEnum({ Finished: {}, Reset: {} })

export default Html.component({
  name: "WizardStepsDemo",
  model: Schema.Struct({ complete: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ complete: false }),
  update: {
    Finished: ($) => $.evolve({ complete: true }),
    Reset: ($) => $.evolve({ complete: false }),
  },
  view: (h, model) =>
    h.div.class("w-[420px]").children(
      WizardSteps(h, {
        key: "main",
        complete: model.complete,
        onComplete: () => Message.Finished(),
        steps: [
          { id: "account", label: "Account", content: h.p.children("Create your account with a work email.") },
          { id: "profile", label: "Profile", content: h.p.children("Add your name and a photo.") },
          { id: "team", label: "Team", content: h.p.children("Invite the people you work with.") },
          { id: "launch", label: "Launch", content: h.p.children("Review everything and finish.") },
        ],
      })
    ),
})
