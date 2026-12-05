"use client"

import {
  ChartMarkers,
  ChartTooltip,
  Grid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 24 }, (_, i) => ({
  date: new Date(2025, 0, 1 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}))

const items = [
  { date: new Date(2025, 0, 6), icon: "A", title: "Launch", description: "Version 1.0 shipped" },
  { date: new Date(2025, 0, 6), icon: "B", title: "Campaign", description: "Spring campaign", href: "#campaign" },
  { date: new Date(2025, 0, 6), icon: "C", title: "Press", description: "Press release" },
  { date: new Date(2025, 0, 14), icon: "D", title: "Outage", color: "var(--chart-2)" },
  { date: new Date(2025, 0, 20), icon: "E", title: "Pricing" },
]

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <LineChart data={data} margin={{ top: 60 }}>
        <Grid horizontal />
        <Line dataKey="revenue" />
        <XAxis />
        <YAxis />
        <ChartTooltip />
        <ChartMarkers items={items} />
      </LineChart>
    </div>
  )
}
