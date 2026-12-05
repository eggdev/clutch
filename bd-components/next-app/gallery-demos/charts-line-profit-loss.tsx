"use client"
import { useState } from "react"

import {
  ChartTooltip,
  Grid,
  Line,
  LineChart,
  ProfitLossLegend,
  ProfitLossLegendHoverProvider,
  ProfitLossLine,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  pnl: Math.round(Math.sin(i * 0.55) * 400 + 60),
}))

export default function Demo() {
  const [hovered, setHovered] = useState<number | null>(null)
  return (
    <ProfitLossLegendHoverProvider hoveredIndex={hovered}>
      <div className="flex flex-col gap-2">
        <LineChart data={data}>
          <Grid highlightRowValues={[0]} horizontal />
          <Line dataKey="pnl" fadeEdges={false} showHighlight={false} stroke="transparent" />
          <ProfitLossLine dataKey="pnl" />
          <XAxis />
          <YAxis />
          <ChartTooltip />
        </LineChart>
        <ProfitLossLegend hoveredIndex={hovered} onHoverChange={setHovered} />
      </div>
    </ProfitLossLegendHoverProvider>
  )
}
