import { ExpandingSearch } from "@/components/ui/ix-expanding-search"
import { stateless } from "../demo.ts"

export default stateless("ExpandingSearchDemo", (h) =>
  h.div.class("flex flex-col gap-8").children(
    h.div.class("w-[360px]").children(
      ExpandingSearch(h, { key: "right", label: "Search projects", placeholder: "Search projects" })
    ),
    h.div.class("w-[360px]").children(
      ExpandingSearch(h, {
        key: "left",
        align: "left",
        label: "Search people",
        placeholder: "Search people",
        defaultOpen: true,
        defaultValue: "design",
        resultCount: 7
      })
    )
  )
)
