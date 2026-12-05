import { Kbd } from "@/components/ui/kbd"
import { stateless } from "../demo.ts"

export default stateless("KbdDemo", (h) =>
  h.div.class("flex flex-col gap-3 text-sm text-muted-foreground").children(
    h.div.class("flex items-center gap-2").children(
      Kbd(h).key("cmd").children("⌘"),
      Kbd(h).key("k").children("K"),
      h.span.key("text").children("Open the command menu")
    ),
    h.div.class("flex items-center gap-2").children(
      Kbd(h).key("shift").children("Shift"),
      Kbd(h).key("enter").children("Enter"),
      Kbd(h, { className: "text-base" }).key("big").children("Esc")
    )
  )
)
