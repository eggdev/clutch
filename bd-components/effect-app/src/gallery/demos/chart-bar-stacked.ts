import { ChartBarStacked } from "@/components/ui/chart-bar-stacked"
import { stateless } from "../demo.ts"

export default stateless("ChartBarStackedDemo", (h) => ChartBarStacked(h, { key: "chart-bar-stacked" }))
