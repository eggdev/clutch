import { TaskBreakdown } from "@/components/blocks/task-breakdown"
import { stateless } from "../demo.ts"

export default stateless("BlockTaskBreakdownDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(TaskBreakdown(h, { key: "task-breakdown" } as any))
)
