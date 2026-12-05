import { ExplodedView } from "@/components/blocks/exploded-view"
import { stateless } from "../demo.ts"

export default stateless("BlockExplodedViewDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ExplodedView(h, { key: "exploded-view" } as any))
)
