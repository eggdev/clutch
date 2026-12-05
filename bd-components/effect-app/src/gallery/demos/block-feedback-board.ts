import { FeedbackBoard } from "@/components/blocks/feedback-board"
import { stateless } from "../demo.ts"

export default stateless("BlockFeedbackBoardDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(FeedbackBoard(h, { key: "feedback-board" } as any))
)
