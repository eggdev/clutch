"use client"

import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart"

const chartData = [
  { day: 1, running: 450, swimming: 300 },
  { day: 2, running: 380, swimming: 420 },
  { day: 3, running: 520, swimming: 120 },
  { day: 4, running: 140, swimming: 550 },
  { day: 5, running: 600, swimming: 350 },
  { day: 6, running: 480, swimming: 400 },
]

const chartConfig = {
  running: { label: "Running", color: "var(--chart-1)" },
  swimming: { label: "Swimming", color: "var(--chart-2)" },
} satisfies ChartConfig

export default function Demo() {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Default tooltip</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          <BarChart accessibilityLayer data={chartData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
            <ChartTooltip />
            <Bar dataKey="running" fill="var(--color-running)" radius={4} />
            <Bar dataKey="swimming" fill="var(--color-swimming)" radius={4} />
          </BarChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Formatters and styles</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          <LineChart data={chartData} margin={{ left: 12, right: 12 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis hide />
            <ChartTooltip
              separator=" = "
              labelFormatter={(label) => `Day ${label}`}
              formatter={(value, name) => [`${value} km`, String(name).toUpperCase()]}
              itemStyle={{ fontWeight: 600 }}
              contentStyle={{ borderRadius: 8, padding: 8 }}
              labelStyle={{ fontSize: 11, marginBottom: 2 }}
              wrapperStyle={{ zIndex: 10 }}
            />
            <Line dataKey="running" type="monotone" stroke="var(--color-running)" strokeWidth={2} dot={false} />
            <Line dataKey="swimming" type="monotone" stroke="var(--color-swimming)" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartContainer>
      </div>
    </div>
  )
}
