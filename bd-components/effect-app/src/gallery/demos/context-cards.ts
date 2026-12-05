import { ContextCard, ContextCards } from "@/components/ui/context-cards"
import { stateless } from "../demo.ts"

export default stateless("ContextCardsDemo", (h) =>
  h.div.class("flex w-[380px] flex-col gap-6").children(
    ContextCards(h, { key: "chunks" }),
    ContextCard(h, {
      title: "Pricing note",
      chars: 1250,
      source: { kind: "PDF", name: "Pricing Policy.pdf" },
      body: "Wholesale pricing is reviewed each quarter."
    })
  )
)
