"use client"

import { Bar, BarChart, CartesianGrid, Line, LineChart, Pie, PieChart, XAxis } from "recharts"

import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart"

const chartData = [
  { month: "Jan", desktop: 186, mobile: 80 },
  { month: "Feb", desktop: 305, mobile: 200 },
  { month: "Mar", desktop: 237, mobile: 120 },
  { month: "Apr", desktop: 73, mobile: 190 },
  { month: "May", desktop: 209, mobile: 130 },
  { month: "Jun", desktop: 214, mobile: 140 },
]

const pieData = [
  { browser: "chrome", visitors: 275, fill: "var(--color-chrome)" },
  { browser: "safari", visitors: 200, fill: "var(--color-safari)" },
  { browser: "firefox", visitors: 187, fill: "var(--color-firefox)" },
  { browser: "edge", visitors: 173, fill: "var(--color-edge)" },
]

const chartConfig = {
  desktop: { label: "Desktop", color: "var(--chart-1)" },
  mobile: { label: "Mobile", color: "var(--chart-2)" },
  chrome: { label: "Chrome", color: "var(--chart-1)" },
  safari: { label: "Safari", color: "var(--chart-2)" },
  firefox: { label: "Firefox", color: "var(--chart-3)" },
  edge: { label: "Edge", color: "var(--chart-4)" },
} satisfies ChartConfig

export default function Demo() {
  return (
    <div className="grid grid-cols-3 gap-4">
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Title and desc</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          <BarChart
            accessibilityLayer
            data={chartData}
            title="Visitors by month"
            desc="Desktop and mobile visitors for January to June"
          >
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
            <ChartTooltip />
            <Bar dataKey="desktop" fill="var(--color-desktop)" radius={4} />
            <Bar dataKey="mobile" fill="var(--color-mobile)" radius={4} />
          </BarChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Title only</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          <LineChart data={chartData} margin={{ left: 12, right: 12 }} title="Desktop visitors">
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
            <ChartTooltip />
            <Line dataKey="desktop" type="monotone" stroke="var(--color-desktop)" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Desc only, pie</div>
        <ChartContainer config={chartConfig} className="mx-auto aspect-square h-[220px]">
          <PieChart desc="Share of visitors by browser">
            <ChartTooltip />
            <Pie data={pieData} dataKey="visitors" nameKey="browser" />
          </PieChart>
        </ChartContainer>
      </div>
    </div>
  )
}
