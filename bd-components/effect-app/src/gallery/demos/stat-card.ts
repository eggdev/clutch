import { StatCard } from "@/components/ui/stat-card"
import { Activity, Icon, TrendingDown, TrendingUp } from "@/lib/icons"
import { stateless } from "../demo.ts"

export default stateless("StatCardDemo", (h) =>
  h.div.class("grid w-[960px] grid-cols-3 gap-4").children(
    StatCard(h, {
      label: "Total revenue",
      value: "$45,231.89",
      change: { value: "+20.1%", trend: "up" },
      description: "from last month",
      icon: Icon(h, TrendingUp, { className: "size-4" })
    }).key("revenue"),
    StatCard(h, {
      label: "Active residents",
      value: 2350,
      change: { value: "-3.2%", trend: "down" },
      description: "since last week",
      icon: Icon(h, Activity, { className: "size-4" })
    }).key("residents"),
    StatCard(h, {
      label: "Occupancy",
      value: "94%",
      change: { value: "0.0%", trend: "neutral" }
    }).key("occupancy")
  )
)
