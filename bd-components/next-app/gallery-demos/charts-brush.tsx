"use client"

import {
  Area,
  AreaChart,
  ChartBrush,
  ChartBrushLayout,
  ChartTooltip,
  Grid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 90 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  value: Math.round(1000 + Math.sin(i * 0.25) * 260 + Math.cos(i * 0.07) * 180 + i * 6),
}))

const initialSelection = { start: new Date(2025, 0, 21), end: new Date(2025, 1, 25) }

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <ChartBrushLayout
        brushStrip={({ onBrushSelectionChange }) => (
          <AreaChart
            aspectRatio=""
            className="h-full"
            data={data}
            margin={{ top: 8, right: 40, bottom: 8, left: 40 }}
          >
            <Area dataKey="value" showHighlight={false} />
            <ChartBrush onSelectionChange={onBrushSelectionChange} />
          </AreaChart>
        )}
        className="h-[380px]"
        data={data}
        enabled
        height={80}
      >
        {({ xDomain, xDomainSlotCount }) => (
          <LineChart
            aspectRatio=""
            className="h-full"
            data={data}
            tweenYDomainOnXDomainChange
            xDomain={xDomain}
            xDomainSlotCount={xDomainSlotCount}
          >
            <Grid horizontal />
            <Line dataKey="value" />
            <XAxis />
            <YAxis />
            <ChartTooltip />
          </LineChart>
        )}
      </ChartBrushLayout>
      <AreaChart
        aspectRatio=""
        className="h-[80px]"
        data={data}
        margin={{ top: 8, right: 40, bottom: 8, left: 40 }}
      >
        <Area dataKey="value" showHighlight={false} />
        <ChartBrush
          initialSelection={initialSelection}
          selectionPattern={{ preset: "diagonal", color: "var(--chart-1)", opacity: 0.35 }}
        />
      </AreaChart>
    </div>
  )
}
