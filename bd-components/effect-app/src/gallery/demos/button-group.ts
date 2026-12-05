import { Button } from "@/components/ui/button"
import { ButtonGroup, ButtonGroupItem } from "@/components/ui/button-group"
import { stateless } from "../demo.ts"

export default stateless("ButtonGroupDemo", (h) =>
  h.div.class("flex flex-col items-start gap-6").children(
    ButtonGroup(h).key("attached").children(
      Button(h, { variant: "outline" }).children("Years"),
      Button(h, { variant: "outline" }).children("Months"),
      Button(h, { variant: "outline" }).children("Days")
    ),
    ButtonGroup(h, { orientation: "vertical", className: "w-40" }).key("vertical").children(
      Button(h, { variant: "outline" }).children("Top"),
      Button(h, { variant: "outline" }).children("Middle"),
      Button(h, { variant: "outline" }).children("Bottom")
    ),
    ButtonGroup(h, { attached: false }).key("detached").children(
      ButtonGroupItem(h).key("cancel").children(Button(h, { variant: "secondary" }).children("Cancel")),
      ButtonGroupItem(h).key("save").children(Button(h).children("Save"))
    )
  )
)
