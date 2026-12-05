import { stateless } from "../demo.ts"
import { WebhookTester } from "@/components/blocks/webhook-tester"

export default stateless("BlockWebhookTesterDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(WebhookTester(h, { key: "webhook-tester" } as any))
    )
)
