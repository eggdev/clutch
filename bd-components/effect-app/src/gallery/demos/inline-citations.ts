import { InlineCitations } from "@/components/ui/inline-citations"
import { stateless } from "../demo.ts"

export default stateless("InlineCitationsDemo", (h) =>
  h.div.class("w-[520px]").children(InlineCitations(h))
)
