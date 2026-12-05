import { ChartPieStacked } from "@/components/ui/chart-pie-stacked"
import { stateless } from "../demo.ts"

export default stateless("ChartPieStackedDemo", (h) => ChartPieStacked(h, { key: "chart-pie-stacked" }))
