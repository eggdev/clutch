import { stateless } from "../demo.ts"
import { BillingOverview } from "@/components/blocks/billing-overview"

export default stateless("BlockBillingOverviewDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(BillingOverview(h, { key: "billing-overview" } as any))
    )
)
