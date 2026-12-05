import { ChartPieDonut } from "@/components/ui/chart-pie"
import { stateless } from "../demo.ts"

export default stateless("ChartPieDemo", (h) => ChartPieDonut(h, { key: "chart-pie" }))
