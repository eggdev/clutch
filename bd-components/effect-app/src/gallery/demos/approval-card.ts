import { ApprovalCard } from "@/components/ui/approval-card"
import { stateless } from "../demo.ts"

export default stateless("ApprovalCardDemo", (h) =>
  h.div.class("w-[320px]").children(ApprovalCard(h, { key: "approval" }))
)
