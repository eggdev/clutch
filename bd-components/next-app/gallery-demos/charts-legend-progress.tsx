"use client"
import { useState } from "react"

import {
  ChartLegend,
  Legend,
  LegendItemComponent,
  LegendLabel,
  LegendMarker,
  LegendProgress,
  LegendValue,
} from "@/components/ui/charts"

const items = [
  { label: "Direct", value: 420, maxValue: 600, color: "var(--chart-1)" },
  { label: "Referral", value: 260, maxValue: 600, color: "var(--chart-2)" },
  { label: "Organic", value: 580, maxValue: 600, color: "var(--chart-3)" },
]

export default function Demo() {
  const [hovered, setHovered] = useState<number | null>(null)
  return (
    <div className="flex w-80 flex-col gap-8">
      <Legend items={items} title="Uncontrolled legend">
        <LegendItemComponent className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <LegendMarker />
            <LegendLabel className="flex-1 text-sm font-medium" />
            <LegendValue showPercentage />
          </div>
          <LegendProgress />
        </LegendItemComponent>
      </Legend>
      <ChartLegend
        hoveredIndex={hovered}
        items={items}
        onHover={setHovered}
        showProgress
        title="Chart legend"
      />
    </div>
  )
}
