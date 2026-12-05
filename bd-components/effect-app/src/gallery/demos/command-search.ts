import { CommandSearch } from "@/components/ui/command-search"
import { stateless } from "../demo.ts"

export default stateless("CommandSearchDemo", (h) =>
  h.div.class("flex items-start gap-10").children(
    CommandSearch(h, { key: "default" }),
    CommandSearch(h, {
      key: "custom",
      suggestions: ["Find suppliers", "Audit costs", "Review menu", "Plan launch"],
      placeholder: "Search tasks"
    })
  )
)
