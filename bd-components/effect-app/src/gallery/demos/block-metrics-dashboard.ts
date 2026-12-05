import { MetricsDashboard } from "@/components/blocks/metrics-dashboard"
import { stateless } from "../demo.ts"

export default stateless("BlockMetricsDashboardDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(MetricsDashboard(h, { key: "metrics-dashboard" } as any))
)
