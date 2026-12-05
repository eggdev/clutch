import { stateless } from "../demo.ts"
import { UsageBilling } from "@/components/blocks/usage-billing"

export default stateless("BlockUsageBillingDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(UsageBilling(h, { key: "usage-billing" } as any))
)
