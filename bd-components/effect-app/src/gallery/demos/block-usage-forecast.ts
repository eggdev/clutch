import { UsageForecast } from "@/components/blocks/usage-forecast"
import { stateless } from "../demo.ts"

export default stateless("BlockUsageForecastDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(UsageForecast(h, { key: "usage-forecast" } as any))
)
