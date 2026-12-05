import { ChartPieSimple } from "@/components/ui/chart-pie-simple"
import { stateless } from "../demo.ts"

export default stateless("ChartPieSimpleDemo", (h) => ChartPieSimple(h, { key: "chart-pie-simple" }))
