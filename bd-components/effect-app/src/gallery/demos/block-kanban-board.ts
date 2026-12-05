import { KanbanBoard } from "@/components/blocks/kanban-board"
import { stateless } from "../demo.ts"

export default stateless("BlockKanbanBoardDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(KanbanBoard(h, { key: "kanban-board-block" } as any))
)
