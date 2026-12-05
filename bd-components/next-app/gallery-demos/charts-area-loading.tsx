"use client"

import { AreaChartLoading } from "@/components/ui/charts"

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <AreaChartLoading />
      <AreaChartLoading label="Fetching" loadingStyle="sweep" />
    </div>
  )
}
