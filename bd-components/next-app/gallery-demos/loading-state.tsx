"use client"
import { StartGate } from "./ai-start-gate"
import { LoadingState } from "@/components/ui/loading-state"

// The elapsed counter ticks from mount, so the demo mounts the loaders on a
// click and both pages are compared at the same moments after it.
export default function Demo() {
  return (
    <StartGate>
      <div className="flex flex-col gap-6">
        <LoadingState label="Churning" />
        <LoadingState label="Reading files" variant="Dots" />
        <LoadingState label="Indexing" variant="Orbit" />
      </div>
    </StartGate>
  )
}
