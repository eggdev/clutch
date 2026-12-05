"use client"
import { StartGate } from "./ai-start-gate"
import { Button } from "@/components/ui/button"
import { TypingIndicator, useTypingPresence } from "@/components/ui/ix-typing-indicator"

function Chat() {
  const api = useTypingPresence()
  const controls: Array<[string, () => void]> = [
    ["Ada types", () => api.ping("Ada")],
    ["Ben types", () => api.ping("Ben")],
    ["Cleo types", () => api.ping("Cleo")],
    ["Ada sends", () => api.send("Ada")],
    ["Ben stops", () => api.clear("Ben")],
    ["Reset", () => api.reset()],
  ]
  return (
    <div className="flex w-[420px] flex-col gap-6">
      <div className="flex h-12 items-center">
        <TypingIndicator typists={api.typists} sending={api.sending} />
      </div>
      <div className="flex flex-wrap gap-2">
        {controls.map(([label, run]) => (
          <Button key={label} variant="outline" size="sm" onClick={run}>
            {label}
          </Button>
        ))}
      </div>
    </div>
  )
}

export default function Demo() {
  return (
    <StartGate>
      <Chat />
    </StartGate>
  )
}
