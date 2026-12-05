import { ChartTooltipLabelFormatter } from "@/components/ui/chart-tooltip-label-formatter"
import { stateless } from "../demo.ts"

export default stateless("ChartTooltipLabelFormatterDemo", (h) => ChartTooltipLabelFormatter(h, { key: "chart-tooltip-label-formatter" }))
