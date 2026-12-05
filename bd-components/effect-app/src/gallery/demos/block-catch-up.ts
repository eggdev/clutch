import { stateless } from "../demo.ts"
import { CatchUp } from "@/components/blocks/catch-up"

export default stateless("BlockCatchUpDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(h.div.class("rounded-2xl border border-border bg-background").children(CatchUp(h, { key: "catch-up" } as any)))
)
