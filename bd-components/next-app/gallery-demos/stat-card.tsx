"use client"
import { Activity, TrendingUp } from "lucide-react"

import { StatCard } from "@/components/ui/stat-card"

export default function Demo() {
  return (
    <div className="grid w-[960px] grid-cols-3 gap-4">
      <StatCard
        label="Total revenue"
        value="$45,231.89"
        change={{ value: "+20.1%", trend: "up" }}
        description="from last month"
        icon={<TrendingUp className="size-4" />}
      />
      <StatCard
        label="Active residents"
        value={2350}
        change={{ value: "-3.2%", trend: "down" }}
        description="since last week"
        icon={<Activity className="size-4" />}
      />
      <StatCard label="Occupancy" value="94%" change={{ value: "0.0%", trend: "neutral" }} />
    </div>
  )
}
