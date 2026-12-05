import { StreamingFollowUps, StreamingSources, StreamingText } from "@/components/ui/streaming-text"
import { gated } from "../ai-start-gate.ts"

const sources = [
  { name: "Scoop Data", host: "scoopdata.io" },
  { name: "Trends Index", host: "trends.google.com" }
]

export default gated("StreamingTextDemo", (h) =>
  h.div.class("flex w-[380px] flex-col gap-8").children(
    StreamingText(h, { key: "answer" }),
    StreamingSources(h, { sources, totalCount: 5 }),
    StreamingFollowUps(h, { items: ["Show last year", "Break down by store"] })
  )
)
