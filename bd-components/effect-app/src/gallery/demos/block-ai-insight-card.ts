import { stateless } from "../demo.ts"
import { AiInsightCard } from "@/components/blocks/ai-insight-card"

export default stateless("BlockAiInsightCardDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(AiInsightCard(h, { key: "ai-insight-card" } as any))
    )
)
