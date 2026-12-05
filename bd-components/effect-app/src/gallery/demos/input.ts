import { Input } from "@/components/ui/input"
import { stateless } from "../demo.ts"

export default stateless("InputDemo", (h) =>
  h.div.class("flex flex-col gap-4 w-[320px]").children(
    Input(h).attr("type", "email").attr("placeholder", "Email"),
    Input(h).attr("type", "text").attr("placeholder", "Disabled").attr("disabled", ""),
    Input(h, { size: "sm" }).attr("type", "text").attr("placeholder", "Small input"),
    Input(h).attr("type", "text").attr("aria-invalid", "true").attr("value", "Invalid value")
  )
)
