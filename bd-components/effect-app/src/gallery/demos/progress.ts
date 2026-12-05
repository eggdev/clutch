import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"

const Message = UiSchema.TaggedEnum({ Advanced: {}, Reset: {} })

export default Html.component({
  name: "ProgressDemo",
  model: Schema.Struct({ value: Schema.Number }),
  message: Message
}).make({
  init: () => ({ value: 33 }),
  update: {
    Advanced: ($) => $.evolve({ value: Math.min(100, $.model.value + 25) }),
    Reset: ($) => $.evolve({ value: 0 })
  },
  view: (h, model) =>
    h.div.class("flex w-[480px] flex-col gap-4").children(
      Progress(h, { value: model.value }),
      Progress(h),
      h.div.class("flex gap-3").children(
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.Advanced()).children("Advance"),
        Button(h, { variant: "ghost", size: "sm" }).on("click", Message.Reset()).children("Reset")
      )
    )
})
