import { DiffTable } from "@/components/ui/diff-table"
import { stateless } from "../demo.ts"

export default stateless("DiffTableDemo", (h) => h.div.class("w-[380px]").children(DiffTable(h)))
