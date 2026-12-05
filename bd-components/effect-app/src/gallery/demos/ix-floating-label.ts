import { FloatingLabelInput } from "@/components/ui/ix-floating-label"
import { stateless } from "../demo.ts"

export default stateless("FloatingLabelDemo", (h) =>
  h.div.class("flex w-[320px] flex-col gap-4").children(
    FloatingLabelInput(h, { key: "email", label: "Email", type: "email", hint: "We never share it" }),
    FloatingLabelInput(h, {
      key: "name",
      label: "Display name",
      defaultValue: "Ada",
      maxLength: 20,
      hint: "Shown on your profile",
      required: true
    }),
    FloatingLabelInput(h, { key: "code", label: "Invite code", invalid: true, hint: "That code has expired" }),
    FloatingLabelInput(h, { key: "locked", label: "Workspace", defaultValue: "Acme", disabled: true })
  )
)
