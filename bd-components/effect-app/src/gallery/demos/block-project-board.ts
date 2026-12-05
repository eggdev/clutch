import { ProjectBoard } from "@/components/blocks/project-board"
import { stateless } from "../demo.ts"

export default stateless("BlockProjectBoardDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ProjectBoard(h, { key: "project-board" } as any))
)
