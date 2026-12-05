import { ChartAreaStacked } from "@/components/ui/chart-area-stacked"
import { stateless } from "../demo.ts"

export default stateless("ChartAreaStackedDemo", (h) => ChartAreaStacked(h, { key: "chart-area-stacked" }))
