import { CycleProgress } from "@/components/blocks/cycle-progress"
import { stateless } from "../demo.ts"

export default stateless("BlockCycleProgressDemo", (h) =>
  h.div.class("w-[344px] bg-muted px-6 py-8 text-foreground").children(CycleProgress(h))
)
