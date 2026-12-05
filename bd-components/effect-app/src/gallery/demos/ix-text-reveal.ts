import { TextReveal } from "@/components/ui/ix-text-reveal"
import { stateless } from "../demo.ts"

export default stateless("IxTextRevealDemo", (h) =>
  h.div.class("flex w-[420px] flex-col gap-6").children(
    h.div
      .key("words")
      .attrs({ id: "words", tabindex: "0" })
      .class("h-32 overflow-y-auto rounded-md border border-border p-3")
      .children(
        h.div.key("a").class("h-48"),
        h.p
          .key("p")
          .class("text-lg font-medium")
          .children(TextReveal(h, { key: "words", text: "A calm, well lit lobby greets every visitor at the door." })),
        h.div.key("b").class("h-24")
      ),
    h.div
      .key("chars")
      .attrs({ id: "chars", tabindex: "0" })
      .class("h-32 overflow-y-auto rounded-md border border-border p-3")
      .children(
        h.div.key("a").class("h-48"),
        h.p
          .key("p")
          .class("text-lg font-medium")
          .children(TextReveal(h, { key: "chars", text: "Quiet hours begin at ten", by: "character", stagger: 0.04 })),
        h.div.key("b").class("h-24")
      )
  )
)
