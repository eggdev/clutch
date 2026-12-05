import { MarketTerminal } from "@/components/blocks/market-terminal"
import { stateless } from "../demo.ts"

export default stateless("BlockMarketTerminalDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(MarketTerminal(h, { key: "market-terminal" } as any))
)
