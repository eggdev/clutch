import { stateless } from "../demo.ts"
import { SeatManager } from "@/components/blocks/seat-manager"

export default stateless("BlockSeatManagerDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(
      h.div
        .class("min-h-[40.75rem] rounded-2xl border border-border bg-background px-6 py-8")
        .children(SeatManager(h, { key: "seat-manager" } as any))
    )
)
