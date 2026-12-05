"use client"
import { StartGate } from "./ai-start-gate"
import { StreamingFollowUps, StreamingSources, StreamingText } from "@/components/ui/streaming-text"

const sources = [
  { name: "Scoop Data", host: "scoopdata.io" },
  { name: "Trends Index", host: "trends.google.com" },
]

export default function Demo() {
  return (
    <StartGate>
      <div className="flex w-[380px] flex-col gap-8">
        <StreamingText />
        <StreamingSources sources={sources} totalCount={5} />
        <StreamingFollowUps items={["Show last year", "Break down by store"]} />
      </div>
    </StartGate>
  )
}
