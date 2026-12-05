"use client"
import { useState } from "react"
import { StartGate } from "./ai-start-gate"
import { StreamingText } from "@/components/ui/ix-streaming-text"

const first =
  "Start with the walkthrough list. Check every key, light and sign before the doors open, then give each task one named owner.\nUpdate the list as items close."
const second = "Paused until someone asks for the rest of the answer."

function Answers() {
  const [finished, setFinished] = useState(0)
  return (
    <div className="flex w-[420px] flex-col gap-6">
      <StreamingText text={first} label="Checklist answer" onDone={() => setFinished((n) => n + 1)} />
      <StreamingText text={second} label="Waiting answer" autoStart={false} />
      <p className="text-xs text-muted-foreground">Finished streams: {finished}</p>
    </div>
  )
}

export default function Demo() {
  return (
    <StartGate>
      <Answers />
    </StartGate>
  )
}
