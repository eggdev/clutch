import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { TaskSteps } from "@/components/ui/ix-task-steps"

const steps = [
  { id: "fetch", label: "Fetch the repository", meta: "1.2s" },
  { id: "install", label: "Install dependencies", meta: "8.4s" },
  { id: "build", label: "Build the project", meta: "21s" },
  { id: "test", label: "Run the test suite" },
  { id: "deploy", label: "Deploy to preview" },
]

const Message = UiSchema.TaggedEnum({ Advanced: {}, Failed: {}, Reset: {} })

export default Html.component({
  name: "TaskStepsDemo",
  model: Schema.Struct({ current: Schema.Number, failed: Schema.Boolean }),
  message: Message,
}).make({
  init: () => ({ current: 1, failed: false }),
  update: {
    Advanced: ($) => $.evolve({ current: Math.min(steps.length, $.model.current + 1), failed: false }),
    Failed: ($) => $.evolve({ failed: true }),
    Reset: ($) => $.evolve({ current: 0, failed: false }),
  },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-4").children(
      TaskSteps(h, { key: "run", steps, current: model.current, failed: model.failed }),
      h.div.class("flex gap-2").children(
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.Advanced()).children("Advance"),
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.Failed()).children("Fail"),
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.Reset()).children("Reset"),
      ),
    ),
})
