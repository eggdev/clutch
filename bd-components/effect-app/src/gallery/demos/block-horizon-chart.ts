import { HorizonChart } from "@/components/blocks/horizon-chart"
import { stateless } from "../demo.ts"

export default stateless("BlockHorizonChartDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(HorizonChart(h, { key: "horizon-chart" } as any))
)
