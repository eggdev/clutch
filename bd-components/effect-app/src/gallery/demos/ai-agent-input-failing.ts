import { AiAgentInput } from "@/components/ui/ai-agent-input"
import { stateless } from "../demo.ts"

const failing = async (_prompt: string, _signal?: AbortSignal): Promise<string> => {
  await new Promise((r) => setTimeout(r, 300))
  throw new Error("enhance failed")
}

export default stateless("AiAgentInputFailingDemo", (h) =>
  h.div.class("w-[560px]").children(AiAgentInput(h, { key: "agent-input-failing", onEnhance: failing }))
)
