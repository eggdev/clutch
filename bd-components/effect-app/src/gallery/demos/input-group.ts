import { InputGroup } from "@/components/ui/input-group"
import { Input } from "@/components/ui/input"
import { stateless } from "../demo"

export default stateless("InputGroupDemo", (h) =>
  h.div.class("flex w-[360px] flex-col gap-4").children(
    InputGroup(h, {
      prefix: "https://",
      suffix: ".com",
      children: Input(h).attr("placeholder", "mysite").attr("aria-label", "Site")
    }),
    InputGroup(h, { prefix: "$", children: Input(h).attr("placeholder", "0.00").attr("aria-label", "Amount") }),
    InputGroup(h, {
      suffix: "kg",
      size: "sm",
      children: Input(h).attr("placeholder", "Weight").attr("aria-label", "Weight")
    }),
    InputGroup(h, {
      prefix: "@",
      error: true,
      children: Input(h).attr("value", "taken-name").attr("aria-label", "Handle")
    }),
    InputGroup(h, {
      prefix: "ID",
      disabled: true,
      children: Input(h).attr("placeholder", "Disabled").attr("disabled", "").attr("aria-label", "Disabled")
    })
  ))
