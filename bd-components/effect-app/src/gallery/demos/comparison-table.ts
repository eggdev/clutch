import { ComparisonTable } from "@/components/ui/comparison-table"
import { stateless } from "../demo.ts"

export default stateless("ComparisonTableDemo", (h) =>
  h.div.class("w-[480px]").children(ComparisonTable(h))
)
