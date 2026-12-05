"use client"

import {
  ChartTooltip,
  computeWeekendRanges,
  Grid,
  Line,
  LineChart,
  Weekends,
  XAxis,
  YAxis,
} from "@/components/ui/charts"

const data = Array.from({ length: 21 }, (_, i) => ({
  date: new Date(2025, 0, 6 + i),
  revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
}))

const fmt = (d: Date) => d.toISOString().slice(0, 16)

const calendar = computeWeekendRanges(new Date(2025, 0, 6), new Date(2025, 0, 26))
const centered = computeWeekendRanges(new Date(2025, 0, 6), new Date(2025, 0, 26), {
  align: "centered",
  weekendDays: [5, 6],
})

export default function Demo() {
  return (
    <div className="flex flex-col gap-4">
      <LineChart aspectRatio="3 / 1" data={data}>
        <Grid horizontal />
        <Weekends />
        <Line dataKey="revenue" />
        <XAxis />
        <YAxis />
        <ChartTooltip />
      </LineChart>
      <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground">
        <ul>
          {calendar.map((range) => (
            <li key={fmt(range.start)}>{`calendar ${fmt(range.start)} to ${fmt(range.end)}`}</li>
          ))}
        </ul>
        <ul>
          {centered.map((range) => (
            <li key={fmt(range.start)}>{`centered ${fmt(range.start)} to ${fmt(range.end)}`}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
