"use client"
import { useState } from "react"
import { ReorderList } from "@/components/ui/ix-reorder-list"

const initial = [
  { id: "walk", title: "Unit walkthrough", meta: "9:00" },
  { id: "keys", title: "Key handoff", meta: "9:30" },
  { id: "photos", title: "Move-in photos", meta: "10:15" },
  { id: "meter", title: "Meter readings", meta: "11:00" },
  { id: "lease", title: "Lease signing", meta: "13:30" }
]

export default function Demo() {
  const [items, setItems] = useState(initial)
  const [committed, setCommitted] = useState("none")
  return (
    <div className="flex w-[420px] flex-col gap-3">
      <ReorderList
        items={items}
        getId={(item) => item.id}
        getLabel={(item) => item.title}
        onReorder={setItems}
        onCommit={(next) => setCommitted(next.map((item) => item.id).join(", "))}
        label="Move-in schedule"
      >
        {(item) => (
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">{item.title}</span>
            <span className="text-xs text-muted-foreground">{item.meta}</span>
          </div>
        )}
      </ReorderList>
      <p className="text-xs text-muted-foreground">{`Committed: ${committed}`}</p>
    </div>
  )
}
