import { MrrWaterfall } from "@/components/blocks/mrr-waterfall"
import { stateless } from "../demo.ts"

export default stateless("BlockMrrWaterfallDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(MrrWaterfall(h, { key: "mrr-waterfall" } as any))
)
