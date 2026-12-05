import { stateless } from "../demo.ts"
import { InvoiceStudio } from "@/components/blocks/invoice-studio"

export default stateless("BlockInvoiceStudioDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("overflow-hidden rounded-2xl border border-border bg-background")
        .children(InvoiceStudio(h, { key: "invoice-studio" } as any))
    )
)
