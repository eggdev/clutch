import { SmallMultiples } from "@/components/blocks/small-multiples"
import { stateless } from "../demo.ts"

export default stateless("BlockSmallMultiplesDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(SmallMultiples(h, { key: "small-multiples" } as any))
)
