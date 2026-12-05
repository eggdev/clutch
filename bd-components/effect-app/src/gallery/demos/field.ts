import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { stateless } from "../demo"

export default stateless("FieldDemo", (h) =>
  h.div.class("flex w-[360px] flex-col gap-6").children(
    Field(h, {
      label: "Email",
      htmlFor: "f-email",
      description: "We will never share it.",
      children: Input(h).attr("id", "f-email").attr("type", "email").attr("placeholder", "you@example.com")
    }),
    Field(h, {
      label: "Name",
      htmlFor: "f-name",
      required: true,
      children: Input(h).attr("id", "f-name").attr("placeholder", "Ada Lovelace")
    }),
    Field(h, {
      label: "Nickname",
      htmlFor: "f-nick",
      optional: true,
      children: Input(h).attr("id", "f-nick").attr("placeholder", "Optional")
    }),
    Field(h, {
      label: "Username",
      htmlFor: "f-user",
      error: "That username is taken",
      description: "Hidden by the error",
      children: Input(h).attr("id", "f-user").attr("value", "ada")
    })
  ))
