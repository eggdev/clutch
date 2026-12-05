import { PriorityBadges } from "@/components/blocks/priority-badges"
import { stateless } from "../demo.ts"

export default stateless("BlockPriorityBadgesDemo", (h) =>
  h.div.class("w-[344px] bg-muted px-6 py-10 text-foreground").children(PriorityBadges(h))
)
