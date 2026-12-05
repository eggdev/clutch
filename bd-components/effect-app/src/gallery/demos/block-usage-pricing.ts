import { UsagePricing } from "@/components/blocks/usage-pricing"
import { stateless } from "../demo.ts"

export default stateless("BlockUsagePricingDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(UsagePricing(h, { key: "usage-pricing" } as any))
)
