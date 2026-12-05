import { ThinkingState } from "@/components/ui/thinking-state"
import { stateless } from "../demo.ts"

export default stateless("ThinkingStateDemo", (h) =>
  h.div.class("flex flex-col gap-3 text-sm").children(ThinkingState(h))
)
