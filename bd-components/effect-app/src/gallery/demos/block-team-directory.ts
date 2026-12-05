import { TeamDirectory } from "@/components/blocks/team-directory"
import { stateless } from "../demo.ts"

export default stateless("BlockTeamDirectoryDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(TeamDirectory(h, { key: "team-directory" } as any))
)
