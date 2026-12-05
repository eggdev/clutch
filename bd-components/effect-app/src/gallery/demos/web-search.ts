import { WebSearch } from "@/components/ui/web-search"
import { gated } from "../ai-start-gate.ts"

export default gated("WebSearchDemo", (h) => h.div.class("w-[560px]").children(WebSearch(h, { key: "search" })))
