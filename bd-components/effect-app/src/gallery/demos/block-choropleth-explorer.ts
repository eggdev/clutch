import { ChoroplethExplorer } from "@/components/blocks/choropleth-explorer"
import { stateless } from "../demo.ts"

export default stateless("BlockChoroplethExplorerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ChoroplethExplorer(h, { key: "choropleth-explorer" } as any))
)
