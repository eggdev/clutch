import { SupportConversation } from "@/components/blocks/support-conversation"
import { stateless } from "../demo.ts"

export default stateless("BlockSupportConversationDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SupportConversation(h, { key: "support-conversation" } as any))
)
