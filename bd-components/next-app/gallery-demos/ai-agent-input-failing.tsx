"use client"
import { AiAgentInput } from "@/components/ui/ai-agent-input"

const failing = async (_prompt: string, _signal?: AbortSignal): Promise<string> => {
  await new Promise((r) => setTimeout(r, 300))
  throw new Error("enhance failed")
}

export default function Demo() {
  return (
    <div className="w-[560px]">
      <AiAgentInput onEnhance={failing} />
    </div>
  )
}
