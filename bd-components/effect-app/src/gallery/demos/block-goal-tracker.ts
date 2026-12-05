import { GoalTracker } from "@/components/blocks/goal-tracker"
import { stateless } from "../demo.ts"

export default stateless("BlockGoalTrackerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(GoalTracker(h, { key: "goal-tracker" } as any))
)
