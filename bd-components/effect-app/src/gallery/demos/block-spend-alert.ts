import { stateless } from "../demo.ts"
import { SpendAlert } from "@/components/blocks/spend-alert"

export default stateless("BlockSpendAlertDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(SpendAlert(h, { key: "spend-alert" } as any))
    )
)
