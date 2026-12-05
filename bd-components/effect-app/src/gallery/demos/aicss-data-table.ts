import { AiCssDataTable } from "@/components/ui/aicss-data-table"
import { stateless } from "../demo.ts"

export default stateless("AiCssDataTableDemo", (h) =>
  h.div.class("w-[480px]").children(AiCssDataTable(h))
)
