import { RevenueExplorer } from "@/components/blocks/revenue-explorer"
import { stateless } from "../demo.ts"

export default stateless("BlockRevenueExplorerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(RevenueExplorer(h, { key: "revenue-explorer" } as any))
)
