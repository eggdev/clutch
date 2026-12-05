"use client"
import { StartGate } from "./ai-start-gate"
import { StreamingCode } from "@/components/ui/streaming-code"

export default function Demo() {
  return (
    <StartGate>
      <div className="flex flex-col gap-6">
        <StreamingCode />
        <StreamingCode
          filename="retry.py"
          language="Python"
          code={"def retry(fn, attempts=3):\n    for n in range(attempts):\n        try:\n            return fn()\n"}
        />
      </div>
    </StartGate>
  )
}
