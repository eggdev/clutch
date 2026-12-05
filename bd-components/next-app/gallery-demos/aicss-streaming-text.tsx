"use client"
import { StreamingText } from "@/components/ui/aicss-streaming-text"

const text =
  "Streaming text reveals a reply two characters at a time, so the answer appears as it is written, with a solid caret that blinks once the stream is done."

export default function Demo() {
  return (
    <div className="w-[420px]">
      <StreamingText text={text} />
    </div>
  )
}
