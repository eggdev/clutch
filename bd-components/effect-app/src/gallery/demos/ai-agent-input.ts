import { AiAgentInput } from "@/components/ui/ai-agent-input"
import { stateless } from "../demo.ts"

export default stateless("AiAgentInputDemo", (h) =>
  h.div.class("w-[560px] pt-[340px]").children(AiAgentInput(h, { key: "agent-input" }))
)
