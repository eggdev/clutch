import { SearchResults } from "@/components/blocks/search-results"
import { stateless } from "../demo.ts"

export default stateless("BlockSearchResultsDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SearchResults(h, { key: "search-results" } as any))
)
