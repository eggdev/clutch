import { ThinkingIndicator } from "@/components/ui/thinking-indicator"
import { gated } from "../ai-start-gate.ts"

export default gated("ThinkingIndicatorDemo", (h) =>
  h.div.class("flex flex-col items-start gap-4").children(
    ThinkingIndicator(h, { key: "default" }),
    ThinkingIndicator(h, { key: "custom", words: ["Searching", "Reading the docs", "Writing"], intervalMs: 2500 })
  )
)
