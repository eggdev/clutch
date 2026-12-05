"use client"
import { StartGate } from "./ai-start-gate"
import { ThinkingIndicator } from "@/components/ui/thinking-indicator"

export default function Demo() {
  return (
    <StartGate>
      <div className="flex flex-col items-start gap-4">
        <ThinkingIndicator />
        <ThinkingIndicator words={["Searching", "Reading the docs", "Writing"]} intervalMs={2500} />
      </div>
    </StartGate>
  )
}
