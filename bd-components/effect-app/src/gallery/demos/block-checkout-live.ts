import { stateless } from "../demo.ts"
import { CheckoutLive } from "@/components/blocks/checkout-live"

export default stateless("BlockCheckoutLiveDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("rounded-2xl border border-border bg-background p-8")
        .children(CheckoutLive(h, { key: "checkout-live" } as any))
    )
)
