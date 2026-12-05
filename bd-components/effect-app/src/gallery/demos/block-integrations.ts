import { stateless } from "../demo.ts"
import { Integrations } from "@/components/blocks/integrations"

export default stateless("BlockIntegrationsDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(Integrations(h, { key: "integrations" } as any))
    )
)
