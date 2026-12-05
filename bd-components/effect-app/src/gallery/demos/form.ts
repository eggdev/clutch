import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Form } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

const Message = UiSchema.TaggedEnum({ Saved: { summary: Schema.String }, Failed: {} })

type Values = { username: string; email: string; bio: string }

const resolver = (values: Values) => ({
  username: values.username.length < 2 ? "Username must be at least 2 characters." : undefined,
  email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email) ? undefined : "Enter a valid email address.",
  bio: values.bio.length > 40 ? "Bio must be 40 characters or fewer." : undefined
})

export default Html.component({
  name: "FormDemo",
  model: Schema.Struct({ status: Schema.String }),
  message: Message
}).make({
  init: () => ({ status: "Not submitted" }),
  update: {
    Saved: ($, { summary }) => $.evolve({ status: `Saved ${summary}` }),
    Failed: ($) => $.evolve({ status: "Fix the errors" })
  },
  view: (h, model) =>
    h.div.class("flex w-[360px] flex-col gap-4").children(
      Form(h, {
        key: "profile",
        defaultValues: { username: "", email: "", bio: "" },
        resolver,
        onSubmit: (values) => Message.Saved({ summary: `${values.username} <${values.email}>` }) ,
        onInvalid: () => Message.Failed(),
        view: (form) => {
          const username = form.field("username")
          const email = form.field("email")
          const bio = form.field("bio")
          return form.root(h.form.class("space-y-6")).children(
            username.item().children(
              username.label().children("Username"),
              username.control(Input(h, {}).attr("placeholder", "shadcn")),
              username.description().children("This is your public display name."),
              username.message()
            ),
            email.item().children(
              email.label().children("Email"),
              email.control(Input(h, {}).attr("placeholder", "you@example.com")),
              email.description().children("We only use it for receipts."),
              email.message()
            ),
            bio.item().children(
              bio.label().children("Bio"),
              bio.control(Textarea(h, {}).attr("placeholder", "Tell us a little about yourself"), { as: "textarea" }),
              bio.description().children("Up to 40 characters."),
              bio.message()
            ),
            h.div.class("flex gap-2").children(
              Button(h, {}).attr("type", "submit").children("Submit"),
              form.resetButton(Button(h, { variant: "outline" }).attr("type", "button")).children("Reset")
            )
          )
        }
      }),
      h.p.class("text-sm text-muted-foreground").children(model.status)
    )
})
