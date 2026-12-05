import { InboxTriage } from "@/components/blocks/inbox-triage"
import { stateless } from "../demo.ts"

export default stateless("BlockInboxTriageDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(InboxTriage(h, { key: "inbox-triage" } as any))
)
