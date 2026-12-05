import { stateless } from "../demo.ts"
import { WalletCard } from "@/components/blocks/wallet-card"

export default stateless("BlockWalletCardDemo", (h) =>
  h.div
    .class("flex w-[1056px] justify-center bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("w-[36rem] overflow-hidden rounded-2xl border border-border bg-background")
        .children(WalletCard(h, { key: "wallet-card" } as any))
    )
)
