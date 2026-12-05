import { Textarea } from "@/components/ui/textarea"
import { stateless } from "../demo.ts"

export default stateless("TextareaDemo", (h) =>
  h.div.class("flex flex-col gap-4 w-[420px]").children(
    Textarea(h).attr("placeholder", "Type your message here.").attr("rows", "3"),
    Textarea(h).attr("placeholder", "Disabled notes").attr("disabled", ""),
    Textarea(h, { className: "min-h-[7rem]" }).attr("aria-label", "Notes")
      .value("Ship the port before Friday.")
  )
)
