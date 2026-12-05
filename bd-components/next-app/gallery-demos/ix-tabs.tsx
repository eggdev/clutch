"use client"
import { useState } from "react"
import { Tabs } from "@/components/ui/ix-tabs"

const items = [
  { value: "overview", label: "Overview" },
  { value: "activity", label: "Activity" },
  { value: "billing", label: "Billing", disabled: true },
  { value: "settings", label: "Settings" }
]

export default function Demo() {
  const [value, setValue] = useState("overview")
  return (
    <div className="flex w-[480px] flex-col gap-6">
      <Tabs
        items={items}
        label="Account sections"
        defaultValue="overview"
        renderPanel={(v) => <div className="p-4">{`Panel for ${v}`}</div>}
      />
      <Tabs
        items={items}
        label="Manual sections"
        activation="manual"
        value={value}
        onValueChange={setValue}
        renderPanel={(v) => <div className="p-4">{`Manual panel for ${v}`}</div>}
      />
      <p className="text-sm text-muted-foreground">{`Selected: ${value}`}</p>
    </div>
  )
}
