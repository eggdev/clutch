"use client"

import { useState } from "react"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, XAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart"

const chartData = [
  { month: "January", desktop: 186, mobile: 80, tablet: 40, watch: 20 },
  { month: "February", desktop: 305, mobile: 200, tablet: 90, watch: 35 },
  { month: "March", desktop: 237, mobile: 120, tablet: 60, watch: 25 },
  { month: "April", desktop: 73, mobile: 190, tablet: 80, watch: 30 },
  { month: "May", desktop: 209, mobile: 130, tablet: 50, watch: 15 },
  { month: "June", desktop: 214, mobile: 140, tablet: 70, watch: 28 },
]

const chartConfig = {
  desktop: { label: "Desktop", color: "var(--chart-1)" },
  mobile: { label: "Mobile", color: "var(--chart-2)" },
  tablet: { label: "Tablet", color: "var(--chart-3)" },
  watch: { label: "Watch", color: "var(--chart-4)" },
} satisfies ChartConfig

const axis = (
  <XAxis
    dataKey="month"
    tickLine={false}
    axisLine={false}
    tickMargin={8}
    tickFormatter={(value) => value.slice(0, 3)}
  />
)

const STAR = "M16 2l4.4 9.2 10 1.2-7.4 6.9 2 10L16 24.2 7 29.3l2-10L1.6 12.4l10-1.2z"

function StarIcon({ color }: { color?: string }) {
  return <path d={STAR} fill={color} />
}

const series = ["desktop", "mobile", "tablet"]

export default function Demo() {
  const [hidden, setHidden] = useState<string[]>([])
  const [active, setActive] = useState<string | null>(null)
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Default legend</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[170px] w-full">
          <AreaChart accessibilityLayer data={chartData} margin={{ left: 12, right: 12 }}>
            <CartesianGrid vertical={false} />
            {axis}
            <ChartTooltip />
            <Area dataKey="mobile" type="natural" fill="var(--color-mobile)" fillOpacity={0.4} stroke="var(--color-mobile)" stackId="a" />
            <Area dataKey="desktop" type="natural" fill="var(--color-desktop)" fillOpacity={0.4} stroke="var(--color-desktop)" stackId="a" />
            <ChartLegend />
          </AreaChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Circle icons, top right, formatter</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[170px] w-full">
          <BarChart data={chartData}>
            <CartesianGrid vertical={false} />
            {axis}
            <Bar dataKey="desktop" fill="var(--color-desktop)" radius={4} />
            <Bar dataKey="mobile" fill="var(--color-mobile)" radius={4} />
            <Bar dataKey="tablet" name="Tablet (hidden)" fill="var(--color-tablet)" hide />
            <ChartLegend
              iconType="circle"
              verticalAlign="top"
              align="right"
              formatter={(value) => String(value).toUpperCase()}
            />
          </BarChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Vertical, diamond icons</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[170px] w-full">
          <LineChart data={chartData} margin={{ left: 12, right: 12 }}>
            <CartesianGrid vertical={false} />
            {axis}
            <Line dataKey="desktop" type="monotone" stroke="var(--color-desktop)" strokeWidth={2} dot={false} />
            <Line dataKey="mobile" type="monotone" stroke="var(--color-mobile)" strokeWidth={2} dot={false} />
            <ChartLegend iconType="diamond" layout="vertical" align="right" verticalAlign="middle" />
          </LineChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Symbol and line icons per series</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[170px] w-full">
          <BarChart data={chartData}>
            <CartesianGrid vertical={false} />
            {axis}
            <Bar dataKey="desktop" stackId="a" fill="var(--color-desktop)" legendType="triangle" />
            <Bar dataKey="mobile" stackId="a" fill="var(--color-mobile)" legendType="cross" />
            <Bar dataKey="tablet" stackId="a" fill="var(--color-tablet)" legendType="star" />
            <Bar dataKey="watch" stackId="a" fill="var(--color-watch)" legendType="wye" />
            <ChartLegend />
          </BarChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Click toggles a series, hover dims the others</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[170px] w-full">
          <BarChart data={chartData}>
            <CartesianGrid vertical={false} />
            {axis}
            {series.map((key) => (
              <Bar
                key={key}
                dataKey={key}
                fill={`var(--color-${key})`}
                radius={4}
                hide={hidden.includes(key)}
                fillOpacity={active !== null && active !== key ? 0.3 : 1}
                isAnimationActive={false}
              />
            ))}
            <ChartLegend
              onClick={(entry) => {
                const key = String(entry.dataKey)
                setHidden((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]))
              }}
              onMouseEnter={(entry) => setActive(String(entry.dataKey))}
              onMouseLeave={() => setActive(null)}
            />
          </BarChart>
        </ChartContainer>
      </div>
      <div className="rounded-xl border p-4">
        <div className="mb-2 text-sm font-medium">Custom payload with a legendIcon</div>
        <ChartContainer config={chartConfig} className="aspect-auto h-[170px] w-full">
          <BarChart data={chartData}>
            <CartesianGrid vertical={false} />
            {axis}
            <Bar dataKey="desktop" fill="var(--color-desktop)" radius={4} />
            <Bar dataKey="mobile" fill="var(--color-mobile)" radius={4} />
            <ChartLegend
              payload={[
                { value: "Desktop", type: "square", color: "var(--color-desktop)", legendIcon: <StarIcon /> },
                { value: "Mobile", type: "square", color: "var(--color-mobile)" },
              ]}
            />
          </BarChart>
        </ChartContainer>
      </div>
    </div>
  )
}
