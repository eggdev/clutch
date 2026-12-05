import { AiChat } from "@/components/blocks/ai-chat"
import { stateless } from "../demo.ts"

export default stateless("BlockAiChatDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(AiChat(h, { key: "ai-chat" } as any))
)
