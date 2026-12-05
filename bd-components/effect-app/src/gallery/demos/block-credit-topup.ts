import { stateless } from "../demo.ts"
import { CreditTopup } from "@/components/blocks/credit-topup"

export default stateless("BlockCreditTopupDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("rounded-2xl border border-border bg-background px-8 pb-14 pt-8")
        .children(CreditTopup(h, { key: "credit-topup" } as any))
    )
)
