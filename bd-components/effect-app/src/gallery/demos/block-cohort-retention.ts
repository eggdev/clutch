import { CohortRetention } from "@/components/blocks/cohort-retention"
import { stateless } from "../demo.ts"

export default stateless("BlockCohortRetentionDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(CohortRetention(h, { key: "cohort-retention" } as any))
)
