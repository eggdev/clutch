import { stateless } from "../demo"
import { LineChartLoading } from "@/components/ui/charts/line-chart-loading"

export default stateless("ChartsLineLoadingDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    LineChartLoading(h, { key: "charts-line-loading-pulse" }) as never,
    LineChartLoading(h, { key: "charts-line-loading-sweep", loadingStyle: "sweep", label: "Fetching" }) as never
  )
)
