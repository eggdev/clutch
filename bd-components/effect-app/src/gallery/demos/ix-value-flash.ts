import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Timer } from "@/components/ui/_motion-small-b"
import { ValueFlash } from "@/components/ui/ix-value-flash"
import { gated } from "../ai-start-gate.ts"

const values = [1284, 1319, 988]
const delays = [1500, 4000]

const Message = UiSchema.TaggedEnum({ Stepped: {} })

const Readouts = Html.component({
  name: "IxValueFlashReadouts",
  model: Schema.Struct({ step: Schema.Number }),
  message: Message
}).make({
  init: () => ({ step: 0 }),
  update: { Stepped: ($) => $.evolve({ step: (n) => n + 1 }) },
  view: (h, model) =>
    h.div
      .class("flex w-[360px] items-center gap-6")
      .onMount(
        Timer({ token: `step-${model.step}`, ms: model.step < delays.length ? delays[model.step]! : -1 }).pipe(
          Mount.map(() => Message.Stepped())
        )
      )
      .children(
        h.span.key("label").class("text-sm text-muted-foreground").children("Visitors"),
        ValueFlash(h, {
          key: "visitors",
          value: values[model.step]!,
          label: "Visitors",
          hold: 1800,
          format: (v) => v.toLocaleString("en-US")
        })
      )
})

export default gated("IxValueFlashDemo", (h) => Readouts(h, { key: "readouts" }))
