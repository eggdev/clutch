import { stateless } from "../demo"
import { AreaChartLoading } from "@/components/ui/charts/area-chart-loading"

export default stateless("ChartsAreaLoadingDemo", (h) =>
  h.div.class("flex flex-col gap-4").children(
    AreaChartLoading(h, { key: "charts-area-loading-pulse" }) as never,
    AreaChartLoading(h, { key: "charts-area-loading-sweep", loadingStyle: "sweep", label: "Fetching" }) as never
  )
)
