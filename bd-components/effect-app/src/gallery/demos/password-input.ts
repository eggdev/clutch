import { PasswordInput } from "@/components/ui/password-input"
import { stateless } from "../demo.ts"

export default stateless("PasswordInputDemo", (h) =>
  h.div.class("flex w-[360px] flex-col gap-4").children(
    PasswordInput(h, { key: "password", attrs: { placeholder: "Password" } }),
    PasswordInput(h, { key: "disabled", attrs: { placeholder: "Disabled", disabled: "" } })
  )
)
