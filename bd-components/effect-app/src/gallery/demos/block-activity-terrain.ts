import { ActivityTerrain } from "@/components/blocks/activity-terrain"
import { stateless } from "../demo.ts"

export default stateless("BlockActivityTerrainDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(ActivityTerrain(h, { key: "activity-terrain" } as any))
)
