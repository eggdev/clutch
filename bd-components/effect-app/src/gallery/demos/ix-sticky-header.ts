import { StickyHeader } from "@/components/ui/ix-sticky-header"
import { stateless } from "../demo.ts"

export default stateless("IxStickyHeaderDemo", (h) =>
  h.div.class("w-[420px]").children(
    StickyHeader(h, {
      key: "notes",
      title: "Inspection notes",
      subtitle: "Building A, level 3",
      maxHeight: 260,
      children: h.ul.class("flex flex-col gap-2 px-4 pb-4").children(
        Array.from({ length: 24 }, (_, i) =>
          h.li.key(String(i)).class("text-sm text-muted-foreground").children(`Unit ${100 + i} walkthrough completed with no open items.`)
        )
      )
    })
  )
)
