import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { ThinkingStep, ThinkingStepSources, ThinkingSteps, type StepStatus } from "@/components/ui/thinking-steps"

const Message = UiSchema.TaggedEnum({ Advanced: {}, Reset: {} })

const status = (i: number, current: number): StepStatus => (i < current ? "complete" : i === current ? "active" : "pending")

export default Html.component({
  name: "ThinkingStepsDemo",
  model: Schema.Struct({ current: Schema.Number }),
  message: Message
}).make({
  init: () => ({ current: 1 }),
  update: {
    Advanced: ($) => $.evolve({ current: Math.min(3, $.model.current + 1) }),
    Reset: ($) => $.evolve({ current: 0 })
  },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-6").children(
      ThinkingSteps(h).children(
        ThinkingStep(h, {
          key: "spec",
          status: status(0, model.current),
          title: "Reading project spec",
          description: "Found 12 files in 3 folders"
        }),
        ThinkingStep(h, {
          key: "generate",
          status: status(1, model.current),
          title: "Generating component",
          description: [
            "Drafting the layout from the spec",
            ThinkingStepSources(h, {
              children: [h.span.children("spec.md"), h.span.children("tokens.css"), h.span.children("button.tsx")]
            })
          ]
        }),
        ThinkingStep(h, {
          key: "save",
          status: status(2, model.current),
          title: "Saving result",
          description: "Writing to the project",
          showConnector: false
        })
      ),
      h.div.class("flex gap-2").children(
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.Advanced()).children("Advance"),
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.Reset()).children("Reset")
      )
    )
})
