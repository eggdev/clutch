import { stateless } from "../demo.ts"
import { AiInlineEdit } from "@/components/blocks/ai-inline-edit"

export default stateless("BlockAiInlineEditDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(AiInlineEdit(h, { key: "ai-inline-edit" } as any))
    )
)
