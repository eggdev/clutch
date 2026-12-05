import { FineTuneCard } from "@/components/ui/fine-tune-card"
import { stateless } from "../demo.ts"

export default stateless("FineTuneCardDemo", (h) =>
  h.div.class("w-[260px]").children(FineTuneCard(h, { key: "fine-tune" }))
)
