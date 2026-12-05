import { RevenueGlobe } from "@/components/blocks/revenue-globe"
import { stateless } from "../demo.ts"

export default stateless("BlockRevenueGlobeDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(RevenueGlobe(h, { key: "revenue-globe" } as any))
)
