import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { PhoneInput } from "@/components/ui/phone-input"

const Message = UiSchema.TaggedEnum({ ChangedPhone: { value: Schema.String } })

export default Html.component({
  name: "PhoneInputDemo",
  model: Schema.Struct({ phone: Schema.String }),
  message: Message
}).make({
  init: () => ({ phone: "" }),
  update: { ChangedPhone: ($, { value }) => $.evolve({ phone: value }) },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-8").children(
      PhoneInput(h, { key: "main", value: model.phone, onChange: (value) => Message.ChangedPhone({ value }) }),
      h.p.class("text-sm text-muted-foreground").children(`Number: ${model.phone || "none"}`),
      PhoneInput(h, { key: "gb", value: "020 7946 0958", defaultCountry: "GB" }),
      PhoneInput(h, { key: "off", value: "", disabled: true })
    )
})
