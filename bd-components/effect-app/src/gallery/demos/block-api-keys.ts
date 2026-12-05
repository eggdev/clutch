import { stateless } from "../demo.ts"
import { ApiKeys } from "@/components/blocks/api-keys"

export default stateless("BlockApiKeysDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(ApiKeys(h, { key: "api-keys" } as any))
    )
)
