import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { InlineValidation } from "@/components/ui/ix-inline-validation"

const Message = UiSchema.TaggedEnum({
  ChangedEmail: { value: Schema.String },
  ChangedUsername: { value: Schema.String }
})

const validateEmail = (value: string) =>
  value.length === 0 ? "Enter your email address." : /^\S+@\S+\.\S+$/.test(value) ? null : "That doesn't look like an email address."

const validateUsername = (value: string) =>
  value.length >= 3 ? null : "Usernames need at least three characters, so keep typing until this message goes away."

export default Html.component({
  name: "IxInlineValidationDemo",
  model: Schema.Struct({ email: Schema.String, username: Schema.String }),
  message: Message
}).make({
  init: () => ({ email: "", username: "" }),
  update: {
    ChangedEmail: ($, { value }) => $.evolve({ email: value }),
    ChangedUsername: ($, { value }) => $.evolve({ username: value })
  },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-6").children(
      InlineValidation(h, {
        key: "email",
        label: "Email",
        value: model.email,
        onChange: (value) => Message.ChangedEmail({ value }),
        validate: validateEmail,
        hint: "We never share your email.",
        type: "email",
        placeholder: "you@example.com",
        autoComplete: "email"
      }),
      InlineValidation(h, {
        key: "username",
        label: "Username",
        value: model.username,
        onChange: (value) => Message.ChangedUsername({ value }),
        validate: validateUsername,
        reserveLines: 2,
        required: true,
        placeholder: "ada"
      })
    )
})
