import { TeamMembers } from "@/components/blocks/team-members"
import { stateless } from "../demo.ts"

export default stateless("BlockTeamMembersDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(TeamMembers(h, { key: "team-members" } as any))
)
