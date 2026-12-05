import { stateless } from "../demo.ts"
import { Webhooks } from "@/components/blocks/webhooks"

export default stateless("BlockWebhooksDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(Webhooks(h, { key: "webhooks" } as any))
    )
)
