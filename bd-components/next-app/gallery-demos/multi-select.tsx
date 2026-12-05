"use client"
import * as React from "react"
import { MultiSelect } from "@/components/ui/multi-select"

const options = [
  { label: "Vanilla", value: "vanilla" },
  { label: "Chocolate", value: "chocolate" },
  { label: "Strawberry", value: "strawberry" },
  { label: "Pistachio", value: "pistachio" },
]

export default function Demo() {
  const [flavors, setFlavors] = React.useState<string[]>(["vanilla"])
  const [many, setMany] = React.useState<string[]>([])
  return (
    <div className="flex w-[360px] flex-col gap-4">
      <MultiSelect options={options} value={flavors} onChange={setFlavors} />
      <p className="text-sm text-muted-foreground">{`Selected: ${flavors.join(", ") || "none"}`}</p>
      <MultiSelect options={options} value={many} placeholder="Pick flavors" onChange={setMany} />
      <MultiSelect options={options} value={["chocolate"]} disabled />
    </div>
  )
}
