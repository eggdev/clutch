import { stateless } from "../demo.ts"
import { CheckoutSummary } from "@/components/blocks/checkout-summary"

export default stateless("BlockCheckoutSummaryDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("flex justify-center rounded-2xl border border-border bg-background py-8")
        .children(h.div.class("w-[25.5rem]").children(CheckoutSummary(h, { key: "checkout-summary" } as any)))
    )
)
