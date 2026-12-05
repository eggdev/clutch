import { IssueTracker } from "@/components/blocks/issue-tracker"
import { stateless } from "../demo.ts"

export default stateless("BlockIssueTrackerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted px-6 py-8 text-foreground").children(IssueTracker(h))
)
