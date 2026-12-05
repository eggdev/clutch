import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { ProgressBar } from "@/components/ui/ix-progress-bar"

const Message = UiSchema.TaggedEnum({ SetValue: { value: Schema.NullOr(Schema.Number) } })

export default Html.component({
  name: "ProgressBarDemo",
  model: Schema.Struct({ value: Schema.NullOr(Schema.Number) }),
  message: Message,
}).make({
  init: () => ({ value: 25 }),
  update: { SetValue: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.div.class("flex w-[420px] flex-col gap-6").children(
      ProgressBar(h, { key: "main", value: model.value, label: "Uploading" }),
      ProgressBar(h, { key: "fixed", value: 60, label: "Storage" }),
      h.div.class("flex gap-2").children(
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.SetValue({ value: 0 })).children("0%"),
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.SetValue({ value: 65 })).children("65%"),
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.SetValue({ value: 100 })).children("100%"),
        Button(h, { variant: "outline", size: "sm" }).on("click", Message.SetValue({ value: null })).children("Indeterminate"),
      ),
    ),
})
