import { GanttTimeline } from "@/components/blocks/gantt-timeline"
import { stateless } from "../demo.ts"

export default stateless("BlockGanttTimelineDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(GanttTimeline(h, { key: "gantt-timeline" } as any))
)
