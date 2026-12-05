import { Separator } from "@/components/ui/separator"
import { stateless } from "../demo.ts"

export default stateless("SeparatorDemo", (h) =>
  h.div.class("w-[400px]").children(
    h.div.class("flex flex-col gap-1").children(
      h.div.class("text-sm font-medium").children("Effect UI"),
      h.div.class("text-sm text-muted-foreground").children("Components for the web, without React.")
    ),
    Separator(h, { className: "my-4" }),
    h.div.class("flex h-5 items-center gap-4 text-sm").children(
      h.span.key("blog").children("Blog"),
      Separator(h, { orientation: "vertical" }).key("v1"),
      h.span.key("docs").children("Docs"),
      Separator(h, { orientation: "vertical" }).key("v2"),
      h.span.key("source").children("Source")
    ),
    Separator(h, { decorative: false, className: "my-4" })
  )
)
