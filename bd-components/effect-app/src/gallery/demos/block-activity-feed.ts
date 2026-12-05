import { ActivityFeed } from "@/components/blocks/activity-feed"
import { stateless } from "../demo.ts"

export default stateless("BlockActivityFeedDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ActivityFeed(h, { key: "activity-feed" } as any))
)
