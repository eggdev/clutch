import { AgentChat } from "@/components/ui/agent-chat"
import { stateless } from "../demo.ts"

export default stateless("AgentChatDemo", (h) =>
  h.div.class("w-[380px]").children(AgentChat(h, { key: "chat" }))
)
