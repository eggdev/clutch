"use client"
import { useState } from "react"
import { LogoMarquee, type LogoMarqueeItem } from "@/components/ui/ix-logo-marquee"

const Mark = ({ name }: { name: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
      <rect width="14" height="14" rx="4" />
    </svg>
    {name}
  </span>
)

const customers: LogoMarqueeItem[] = [
  { id: "northwind", label: "Northwind" },
  { id: "acme", label: "Acme" },
  { id: "globex", label: "Globex" },
  { id: "initech", label: "Initech" },
  { id: "umbrella", label: "Umbrella", mark: <Mark name="Umbrella" /> },
  { id: "hooli", label: "Hooli" },
  { id: "stark", label: "Stark", mark: <Mark name="Stark" /> },
  { id: "wayne", label: "Wayne" },
  { id: "wonka", label: "Wonka" },
]

const press: LogoMarqueeItem[] = [
  { id: "daily", label: "The Daily", href: "#daily" },
  { id: "weekly", label: "Weekly Review", href: "#weekly" },
  { id: "monthly", label: "Monthly", href: "#monthly" },
  { id: "tribune", label: "Tribune", href: "#tribune" },
]

export default function Demo() {
  const [picked, setPicked] = useState("none")
  return (
    <div className="flex flex-col gap-6">
      <LogoMarquee items={customers} paused label="Customers" onSelect={(item) => setPicked(item.label)} />
      <LogoMarquee items={press} paused direction="right" gap={24} label="Press" />
      <p className="text-sm text-muted-foreground">{`Selected: ${picked}`}</p>
    </div>
  )
}
