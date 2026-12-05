"use client"
import "./date-picker-clock"
import { useState } from "react"
import { DatePicker } from "@/components/ui/date-picker"

export default function Demo() {
  const [date, setDate] = useState<Date | undefined>(undefined)
  return (
    <div className="flex w-[280px] flex-col gap-4">
      <DatePicker value={date} onChange={setDate} />
      <DatePicker value={new Date(2026, 5, 21)} placeholder="Preset" />
      <DatePicker disabled placeholder="Locked" />
      <p className="text-sm text-muted-foreground">{`Picked: ${date ? date.toDateString() : "none"}`}</p>
    </div>
  )
}
