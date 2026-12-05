import { ChartBarDefault } from "@/components/ui/chart-bar"
import { stateless } from "../demo.ts"

export default stateless("ChartBarDefaultDemo", (h) => ChartBarDefault(h, { key: "chart-bar" }))
