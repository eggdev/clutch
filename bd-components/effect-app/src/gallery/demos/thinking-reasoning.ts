import { ThinkingReasoning } from "@/components/ui/thinking-reasoning"
import { gated } from "../ai-start-gate.ts"

export default gated("ThinkingReasoningDemo", (h) => ThinkingReasoning(h, { key: "reasoning" }))
