import { AiCssStreamingText } from "@/components/ui/aicss-streaming-text"
import { stateless } from "../demo.ts"

const text =
  "Streaming text reveals a reply two characters at a time, so the answer appears as it is written, with a solid caret that blinks once the stream is done."

export default stateless("AiCssStreamingTextDemo", (h) =>
  h.div.class("w-[420px]").children(AiCssStreamingText(h, { key: "stream", text }))
)
