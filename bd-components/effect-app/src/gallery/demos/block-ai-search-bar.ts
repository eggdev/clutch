import { stateless } from "../demo.ts"
import { AiSearchBar } from "@/components/blocks/ai-search-bar"

export default stateless("BlockAiSearchBarDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(h.div.class("rounded-2xl border border-border bg-background").children(AiSearchBar(h, { key: "ai-search-bar" } as any)))
)
