import { stateless } from "../demo.ts"
import { CancelFlow } from "@/components/blocks/cancel-flow"

export default stateless("BlockCancelFlowDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(CancelFlow(h, { key: "cancel-flow" } as any))
    )
)
