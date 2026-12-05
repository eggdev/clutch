import { PivotBuilder } from "@/components/blocks/pivot-builder"
import { stateless } from "../demo.ts"

export default stateless("BlockPivotBuilderDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(PivotBuilder(h, { key: "pivot-builder" } as any))
)
