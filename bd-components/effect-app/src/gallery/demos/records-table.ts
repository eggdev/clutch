import { RecordsTable } from "@/components/ui/records-table"
import { stateless } from "../demo.ts"

export default stateless("RecordsTableDemo", (h) => h.div.class("w-[720px]").children(RecordsTable(h)))
