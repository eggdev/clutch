import { ProjectOverview } from "@/components/blocks/project-overview"
import { stateless } from "../demo.ts"

export default stateless("BlockProjectOverviewDemo", (h) =>
  h.div.class("w-[344px] bg-muted px-6 py-8 text-foreground").children(ProjectOverview(h))
)
