import { InvitePeople } from "@/components/blocks/invite-people"
import { stateless } from "../demo.ts"

export default stateless("BlockInvitePeopleDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(InvitePeople(h, { key: "invite-people" } as any))
)
