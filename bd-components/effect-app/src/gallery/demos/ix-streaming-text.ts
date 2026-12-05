import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { StreamingText } from "@/components/ui/ix-streaming-text"
import { gated } from "../ai-start-gate.ts"

const first =
  "Start with the walkthrough list. Check every key, light and sign before the doors open, then give each task one named owner.\nUpdate the list as items close."
const second = "Paused until someone asks for the rest of the answer."

const Message = UiSchema.TaggedEnum({ Finished: {} })

const Answers = Html.component({
  name: "IxStreamingTextDemoBody",
  model: Schema.Struct({ finished: Schema.Number }),
  message: Message
}).make({
  init: () => ({ finished: 0 }),
  update: { Finished: ($) => $.evolve({ finished: (n) => n + 1 }) },
  view: (h, model) =>
    h.div.class("flex w-[420px] flex-col gap-6").children(
      StreamingText(h, { key: "answer", text: first, label: "Checklist answer", onDone: () => Message.Finished() }),
      StreamingText(h, { key: "waiting", text: second, label: "Waiting answer", autoStart: false }),
      h.p.key("count").class("text-xs text-muted-foreground").children(`Finished streams: ${model.finished}`)
    )
})

export default gated("IxStreamingTextDemo", (h) => Answers(h, { key: "answers" }))
