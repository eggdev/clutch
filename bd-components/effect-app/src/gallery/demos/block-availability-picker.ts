import { AvailabilityPicker } from "@/components/blocks/availability-picker"
import { stateless } from "../demo.ts"

export default stateless("BlockAvailabilityPickerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(AvailabilityPicker(h, { key: "availability-picker" } as any))
)
