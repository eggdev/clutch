import { SmartScheduler } from "@/components/blocks/smart-scheduler"
import { stateless } from "../demo.ts"

export default stateless("BlockSmartSchedulerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SmartScheduler(h, { key: "smart-scheduler" } as any))
)
