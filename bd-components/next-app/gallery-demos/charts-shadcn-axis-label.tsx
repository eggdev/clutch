"use client"

import { Bar, BarChart, CartesianGrid, Label, Line, LineChart, XAxis, YAxis } from "recharts"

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

const chartConfig = {
  desktop: { label: "Desktop", color: "var(--chart-1)" },
  mobile: { label: "Mobile", color: "var(--chart-2)" },
} satisfies ChartConfig

export default function Demo() {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">String label and rotated label</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          <LineChart accessibilityLayer data={chartData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} tickMargin={8} height={50} label="Month" />
            <YAxis width={50} tickLine={false} label={{ value: "Visitors", angle: -90, position: "insideLeft" }} />
            <ChartTooltip />
            <Line dataKey="desktop" type="monotone" stroke="var(--color-desktop)" strokeWidth={2} dot={false} />
            <Line dataKey="mobile" type="monotone" stroke="var(--color-mobile)" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">insideBottom with offset, Label child</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          <BarChart data={chartData}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              tickMargin={4}
              height={50}
              label={{ value: "Month of year", position: "insideBottom", offset: -2, fill: "var(--muted-foreground)" }}
            />
            <YAxis width={60} tickLine={false} axisLine={false}>
              <Label value="Sessions" angle={-90} position="left" offset={-2} style={{ textAnchor: "middle" }} />
            </YAxis>
            <ChartTooltip />
            <Bar dataKey="desktop" fill="var(--color-desktop)" radius={4} />
          </BarChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Vertical layout, corner and top positions</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          <BarChart data={chartData} layout="vertical" margin={{ top: 20, right: 20 }}>
            <CartesianGrid horizontal={false} />
            <XAxis type="number" height={40} label={{ value: "Visitors", position: "insideBottomRight", offset: 0 }} />
            <YAxis dataKey="month" type="category" width={60} tickLine={false} label={{ value: "Month", position: "top", offset: 10 }} />
            <ChartTooltip />
            <Bar dataKey="mobile" fill="var(--color-mobile)" radius={4} />
          </BarChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Top and right axes, angled label</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full">
          <LineChart data={chartData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" orientation="top" tickLine={false} height={40} label={{ value: "Top axis", position: "insideTop", offset: 0 }} />
            <YAxis orientation="right" width={60} tickLine={false} label={{ value: "Right axis", angle: 90, position: "insideRight", offset: 10 }} />
            <ChartTooltip />
            <Line dataKey="desktop" type="natural" stroke="var(--color-desktop)" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ChartContainer>
      </div>
    </div>
  )
}
