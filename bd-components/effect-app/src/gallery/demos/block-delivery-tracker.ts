import { DeliveryTracker } from "@/components/blocks/delivery-tracker"
import { stateless } from "../demo.ts"

export default stateless("BlockDeliveryTrackerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(DeliveryTracker(h, { key: "delivery-tracker" } as any))
)
