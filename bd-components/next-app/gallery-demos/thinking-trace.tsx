"use client"
import { StartGate } from "./ai-start-gate"
import { ThinkingTrace, ThinkingTraceItem } from "@/components/ui/thinking-trace"

export default function Demo() {
  return (
    <StartGate>
      <div className="flex w-[380px] flex-col gap-6">
        <ThinkingTrace variant="Steps" />
        <ThinkingTrace variant="Reasoning" />
        <ThinkingTrace variant="Search" />
        <ThinkingTrace variant="Coding" />
        <ThinkingTraceItem title="Checked the cone inventory">3 SKUs</ThinkingTraceItem>
      </div>
    </StartGate>
  )
}
