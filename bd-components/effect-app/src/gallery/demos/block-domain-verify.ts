import { stateless } from "../demo.ts"
import { DomainVerify } from "@/components/blocks/domain-verify"

export default stateless("BlockDomainVerifyDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(DomainVerify(h, { key: "domain-verify" } as any))
    )
)
