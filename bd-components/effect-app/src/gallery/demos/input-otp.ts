import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from "@/components/ui/input-otp"

const Message = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Completed: { value: Schema.String },
  /** The digits-only field's `onChange`: every call, and the value it was given. */
  TriedDigits: { value: Schema.String },
  FilledDigits: {},
  ClearedDigits: {}
})

export default Html.component({
  name: "InputOtpDemo",
  model: Schema.Struct({ value: Schema.String, done: Schema.String, digits: Schema.String, tries: Schema.Number, rejected: Schema.Number }),
  message: Message
}).make({
  init: () => ({ value: "", done: "none", digits: "", tries: 0, rejected: 0 }),
  update: {
    Changed: ($, { value }) => $.evolve({ value }),
    Completed: ($, { value }) => $.evolve({ done: value }),
    // A parent that only accepts digits: it keeps its value when the change has anything else.
    TriedDigits: ($, { value }) =>
      /^\d*$/.test(value)
        ? $.evolve({ digits: value, tries: $.model.tries + 1 })
        : $.evolve({ tries: $.model.tries + 1, rejected: $.model.rejected + 1 }),
    FilledDigits: ($) => $.evolve({ digits: "424242" }),
    ClearedDigits: ($) => $.evolve({ digits: "" })
  },
  view: (h, model) =>
    h.div.class("flex w-[480px] flex-col gap-6").children(
      InputOTP(h, {
        key: "code",
        maxLength: 6,
        value: model.value,
        onChange: (value) => Message.Changed({ value }),
        onComplete: (value) => Message.Completed({ value }),
        attrs: { "aria-label": "Verification code" },
        view: (otp) => [
          InputOTPGroup(h).children(InputOTPSlot(h, otp, 0), InputOTPSlot(h, otp, 1), InputOTPSlot(h, otp, 2)),
          InputOTPSeparator(h),
          InputOTPGroup(h).children(InputOTPSlot(h, otp, 3), InputOTPSlot(h, otp, 4), InputOTPSlot(h, otp, 5))
        ]
      }),
      h.p.class("text-sm text-muted-foreground").children(
        `Value: ${model.value || "empty"}, completed: ${model.done}`
      ),
      InputOTP(h, {
        key: "pin",
        maxLength: 4,
        pattern: "^[0-9]+$",
        attrs: { "aria-label": "PIN" },
        view: (otp) =>
          InputOTPGroup(h).children(
            InputOTPSlot(h, otp, 0),
            InputOTPSlot(h, otp, 1),
            InputOTPSlot(h, otp, 2),
            InputOTPSlot(h, otp, 3)
          )
      }),
      InputOTP(h, {
        key: "paste",
        maxLength: 6,
        pasteTransformer: (text) => text.replace(/\D/g, ""),
        attrs: { "aria-label": "Pasted code" },
        view: (otp) => [
          InputOTPGroup(h).children(InputOTPSlot(h, otp, 0), InputOTPSlot(h, otp, 1), InputOTPSlot(h, otp, 2)),
          InputOTPGroup(h).children(InputOTPSlot(h, otp, 3), InputOTPSlot(h, otp, 4), InputOTPSlot(h, otp, 5))
        ]
      }),
      InputOTP(h, {
        key: "plain",
        maxLength: 4,
        pushPasswordManagerStrategy: "none",
        noScriptCSSFallback: null,
        attrs: { "aria-label": "Plain code" },
        view: (otp) =>
          InputOTPGroup(h).children(
            InputOTPSlot(h, otp, 0),
            InputOTPSlot(h, otp, 1),
            InputOTPSlot(h, otp, 2),
            InputOTPSlot(h, otp, 3)
          )
      }),
      InputOTP(h, {
        key: "locked",
        maxLength: 4,
        value: "12",
        disabled: true,
        attrs: { "aria-label": "Locked code" },
        view: (otp) =>
          InputOTPGroup(h).children(
            InputOTPSlot(h, otp, 0),
            InputOTPSlot(h, otp, 1),
            InputOTPSlot(h, otp, 2),
            InputOTPSlot(h, otp, 3)
          )
      }),
      InputOTP(h, {
        key: "digits",
        maxLength: 6,
        value: model.digits,
        onChange: (value) => Message.TriedDigits({ value }),
        attrs: { "aria-label": "Digits only" },
        view: (otp) =>
          InputOTPGroup(h).children(
            InputOTPSlot(h, otp, 0),
            InputOTPSlot(h, otp, 1),
            InputOTPSlot(h, otp, 2),
            InputOTPSlot(h, otp, 3),
            InputOTPSlot(h, otp, 4),
            InputOTPSlot(h, otp, 5)
          )
      }),
      h.p.class("text-sm text-muted-foreground").children(
        `Digits: ${model.digits || "empty"}, changes: ${model.tries}, refused: ${model.rejected}`
      ),
      h.div.class("flex gap-2").children(
        h.button
          .attr("type", "button")
          .class("rounded-md border px-3 py-1 text-sm")
          .on("click", Message.FilledDigits())
          .children("Fill digits"),
        h.button
          .attr("type", "button")
          .class("rounded-md border px-3 py-1 text-sm")
          .on("click", Message.ClearedDigits())
          .children("Clear digits")
      )
    )
})
