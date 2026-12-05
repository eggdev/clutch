import { MetricExplorer } from "@/components/blocks/metric-explorer"
import { stateless } from "../demo.ts"

export default stateless("BlockMetricExplorerDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(MetricExplorer(h, { key: "metric-explorer" } as any))
)
