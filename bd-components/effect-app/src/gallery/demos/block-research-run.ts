import { stateless } from "../demo.ts"
import { ResearchRun } from "@/components/blocks/research-run"

export default stateless("BlockResearchRunDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(h.div.class("rounded-2xl border border-border bg-background").children(ResearchRun(h, { key: "research-run" } as any)))
)
