import { SeatMap } from "@/components/blocks/seat-map"
import { stateless } from "../demo.ts"

export default stateless("BlockSeatMapDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SeatMap(h, { key: "seat-map" } as any))
)
