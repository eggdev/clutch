import { FeatureVoting } from "@/components/blocks/feature-voting"
import { stateless } from "../demo.ts"

export default stateless("BlockFeatureVotingDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(FeatureVoting(h, { key: "feature-voting" } as any))
)
