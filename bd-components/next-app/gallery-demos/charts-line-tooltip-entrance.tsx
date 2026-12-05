"use client"

import { Grid, Line, LineChart, TooltipBox, useChart, XAxis } from "@/components/ui/charts"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  value: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}))

/** A custom tooltip: a `TooltipBox` with no entrance, so it shows and hides without a fade. */
function StaticTooltip({ animate }: { animate: boolean }) {
  const { tooltipData, width, height, margin, containerRef } = useChart()
  const x = (tooltipData?.x ?? 0) + margin.left
  const y = (tooltipData?.yPositions.value ?? 0) + margin.top
  return (
    <TooltipBox
      animate={animate}
      containerHeight={height}
      containerRef={containerRef}
      containerWidth={width}
      entrance={false}
      visible={tooltipData !== null}
      x={x}
      y={y}
    >
      <div className="px-3 py-2 text-sm">{`value ${String(tooltipData?.point.value ?? "")}`}</div>
    </TooltipBox>
  )
}

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <LineChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Line dataKey="value" />
        <XAxis />
        <StaticTooltip animate />
      </LineChart>
      <LineChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Line dataKey="value" />
        <XAxis />
        <StaticTooltip animate={false} />
      </LineChart>
    </div>
  )
}
