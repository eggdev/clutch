import { stateless } from "../demo.ts"
import { AiFeatureLaunch } from "@/components/blocks/ai-feature-launch"

export default stateless("BlockAiFeatureLaunchDemo", (h) =>
  h.div
    .class("w-[1056px] bg-muted p-6 text-foreground")
    .children(AiFeatureLaunch(h, { key: "ai-feature-launch" } as any))
)
