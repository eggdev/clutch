import { JourneyFlow } from "@/components/blocks/journey-flow"
import { stateless } from "../demo.ts"

export default stateless("BlockJourneyFlowDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(JourneyFlow(h, { key: "journey-flow" } as any))
)
