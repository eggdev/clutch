import { HideOnScroll } from "@/components/ui/ix-hide-on-scroll"
import { stateless } from "../demo.ts"

const rows = Array.from({ length: 24 }, (_, i) => `Inspection note ${i + 1}: unit ${100 + i} walkthrough completed.`)

export default stateless("HideOnScrollDemo", (h) =>
  h.div.class("w-[420px]").children(
    HideOnScroll(h, {
      key: "notes",
      maxHeight: 240,
      label: "Inspection notes",
      bar: [
        h.span.class("text-sm font-medium").children("Inspections"),
        h.button
          .attr("type", "button")
          .class("ml-auto rounded-md border border-border px-2 py-1 text-xs")
          .children("Filter")
      ],
      children: h.ul.class("flex flex-col gap-2 px-3 pb-3").children(
        rows.map((text, i) => h.li.key(String(i)).class("text-sm text-muted-foreground").children(text))
      )
    })
  )
)
