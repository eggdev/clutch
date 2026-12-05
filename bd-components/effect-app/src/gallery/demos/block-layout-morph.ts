import { LayoutMorph } from "@/components/blocks/layout-morph"
import { stateless } from "../demo.ts"

export default stateless("BlockLayoutMorphDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(LayoutMorph(h, { key: "layout-morph" } as any))
)
