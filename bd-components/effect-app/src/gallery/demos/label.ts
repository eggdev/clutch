import { Label } from "@/components/ui/label"
import { stateless } from "../demo.ts"

const field = "h-9 w-64 rounded-md border border-input bg-transparent px-3 text-sm"

export default stateless("LabelDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    h.div.class("flex flex-col gap-2").children(
      Label(h, { htmlFor: "label-demo-email" }).children("Email"),
      h.input.attr("id", "label-demo-email").attr("type", "email").attr("placeholder", "you@example.com").attr("class", field)
    ),
    h.div.class("flex items-center gap-2").children(
      h.input.attr("id", "label-demo-off").attr("type", "checkbox").attr("disabled", "").attr("class", "peer"),
      Label(h, { htmlFor: "label-demo-off" }).children("Disabled checkbox")
    )
  )
)
