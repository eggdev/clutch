import { BudgetVariance } from "@/components/blocks/budget-variance"
import { stateless } from "../demo.ts"

export default stateless("BlockBudgetVarianceDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(BudgetVariance(h, { key: "budget-variance" } as any))
)
