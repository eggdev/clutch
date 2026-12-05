import { ChartTooltipFormatter } from "@/components/ui/chart-tooltip-formatter"
import { stateless } from "../demo.ts"

export default stateless("ChartTooltipFormatterDemo", (h) => ChartTooltipFormatter(h, { key: "chart-tooltip-formatter" }))
