import { StreamingCode } from "@/components/ui/streaming-code"
import { gated } from "../ai-start-gate.ts"

export default gated("StreamingCodeDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    StreamingCode(h, { key: "default" }),
    StreamingCode(h, {
      key: "plain",
      filename: "retry.py",
      language: "Python",
      code: "def retry(fn, attempts=3):\n    for n in range(attempts):\n        try:\n            return fn()\n"
    })
  )
)
