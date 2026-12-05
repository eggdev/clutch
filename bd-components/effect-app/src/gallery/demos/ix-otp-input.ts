import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { OtpInput } from "@/components/ui/ix-otp-input"

const Message = UiSchema.TaggedEnum({
  Edited: {},
  Completed: { value: Schema.String },
  Cleared: {},
  Focused: {}
})

export default Html.component({
  name: "IxOtpInputDemo",
  model: Schema.Struct({
    status: Schema.Literals(["idle", "error", "success"]),
    clearToken: Schema.Number,
    focusToken: Schema.Number
  }),
  message: Message
}).make({
  init: () => ({ status: "idle" as const, clearToken: 0, focusToken: 0 }),
  update: {
    Edited: ($) => ($.model.status === "idle" ? $.model : $.evolve({ status: "idle" })),
    Completed: ($, { value }) => $.evolve({ status: value === "123456" ? "success" : "error" }),
    Cleared: ($) => $.evolve({ clearToken: (n) => n + 1 }),
    Focused: ($) => $.evolve({ focusToken: (n) => n + 1 })
  },
  view: (h, model) =>
    h.div.class("flex w-[420px] flex-col gap-8").children(
      OtpInput(h, {
        key: "code",
        status: model.status,
        hint: "Enter the 6-digit code",
        errorMessage: "That code did not match",
        successMessage: "Code accepted",
        clearToken: model.clearToken,
        focusToken: model.focusToken,
        onChange: () => Message.Edited(),
        onComplete: (value) => Message.Completed({ value })
      }),
      h.div.key("buttons").class("flex gap-2").children(
        Button(h, { variant: "outline", size: "sm" }).key("clear").on("click", Message.Cleared()).children("Clear"),
        Button(h, { variant: "outline", size: "sm" }).key("focus").on("click", Message.Focused()).children("Focus first")
      ),
      OtpInput(h, {
        key: "access",
        length: 4,
        mode: "alphanumeric",
        defaultValue: "A1",
        groupEvery: 2,
        label: "Access code",
        hint: "Letters and digits"
      })
    )
})
