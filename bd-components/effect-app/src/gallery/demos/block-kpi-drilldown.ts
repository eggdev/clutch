import { KpiDrilldown } from "@/components/blocks/kpi-drilldown"
import { stateless } from "../demo.ts"

export default stateless("BlockKpiDrilldownDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(KpiDrilldown(h, { key: "kpi-drilldown" } as any))
)
