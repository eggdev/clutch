import { PricingCalculator } from "@/components/blocks/pricing-calculator"
import { stateless } from "../demo.ts"

export default stateless("BlockPricingCalculatorDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(PricingCalculator(h, { key: "pricing-calculator" } as any))
)
