import { SemanticZoom } from "@/components/blocks/semantic-zoom"
import { stateless } from "../demo.ts"

export default stateless("BlockSemanticZoomDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SemanticZoom(h, { key: "semantic-zoom" } as any))
)
