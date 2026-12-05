"use client"

import { LineChartLoading } from "@/components/ui/charts"

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <LineChartLoading />
      <LineChartLoading label="Fetching" loadingStyle="sweep" />
    </div>
  )
}
