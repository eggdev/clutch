"use client"
import { StartGate } from "./ai-start-gate"
import { WebSearch } from "@/components/ui/web-search"

export default function Demo() {
  return (
    <StartGate>
      <div className="w-[560px]">
        <WebSearch />
      </div>
    </StartGate>
  )
}
