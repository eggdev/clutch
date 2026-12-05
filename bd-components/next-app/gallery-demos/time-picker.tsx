"use client"
import { useState } from "react"
import { TimePicker } from "@/components/ui/time-picker"

export default function Demo() {
  const [last, setLast] = useState("none")
  return (
    <div className="flex w-[320px] flex-col items-start gap-4">
      <TimePicker onChange={setLast} />
      <TimePicker value="17:45" />
      <TimePicker value="09:30" disabled />
      <p className="text-sm text-muted-foreground">{`Last: ${last}`}</p>
    </div>
  )
}
