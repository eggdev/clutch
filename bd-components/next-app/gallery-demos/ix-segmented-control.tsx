"use client"
import { useState } from "react"
import { SegmentedControl } from "@/components/ui/ix-segmented-control"

const ranges = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" }
]

const layouts = [
  { value: "list", label: "List" },
  { value: "grid", label: "Grid" },
  { value: "board", label: "Board", disabled: true },
  { value: "map", label: "Map" }
]

export default function Demo() {
  const [layout, setLayout] = useState("list")
  return (
    <div className="flex flex-col gap-6">
      <SegmentedControl label="Range" options={ranges} defaultValue="week" />
      <SegmentedControl label="Layout" options={layouts} value={layout} onValueChange={setLayout} className="w-80" />
      <p className="text-sm text-muted-foreground">{`Layout: ${layout}`}</p>
    </div>
  )
}
