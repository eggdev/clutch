import { Pagination } from "@/components/ui/ix-pagination"
import { stateless } from "../demo.ts"

export default stateless("PaginationDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    Pagination(h, { key: "many", count: 20, defaultPage: 1 }),
    Pagination(h, { key: "few", count: 5, defaultPage: 3 }),
    Pagination(h, { key: "wide", count: 120, defaultPage: 60, siblings: 2 })
  )
)
