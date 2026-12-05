import { ChartPieLegend } from "@/components/ui/chart-pie-legend"
import { stateless } from "../demo.ts"

export default stateless("ChartPieLegendDemo", (h) => ChartPieLegend(h, { key: "chart-pie-legend" }))
