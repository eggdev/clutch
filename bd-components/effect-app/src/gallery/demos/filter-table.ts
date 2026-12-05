import { FilterTable } from "@/components/ui/filter-table"
import { stateless } from "../demo.ts"

export default stateless("FilterTableDemo", (h) => h.div.class("w-[420px]").children(FilterTable(h)))
