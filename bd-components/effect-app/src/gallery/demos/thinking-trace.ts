import { ThinkingTrace, ThinkingTraceItem } from "@/components/ui/thinking-trace"
import { gated } from "../ai-start-gate.ts"

export default gated("ThinkingTraceDemo", (h) =>
  h.div.class("flex w-[380px] flex-col gap-6").children(
    ThinkingTrace(h, { key: "steps", variant: "Steps" }),
    ThinkingTrace(h, { key: "reasoning", variant: "Reasoning" }),
    ThinkingTrace(h, { key: "search", variant: "Search" }),
    ThinkingTrace(h, { key: "coding", variant: "Coding" }),
    ThinkingTraceItem(h, { title: "Checked the cone inventory", children: "3 SKUs" })
  )
)
