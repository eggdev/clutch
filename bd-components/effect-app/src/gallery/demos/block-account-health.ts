import { AccountHealth } from "@/components/blocks/account-health"
import { stateless } from "../demo.ts"

export default stateless("BlockAccountHealthDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(AccountHealth(h, { key: "account-health" } as any))
)
