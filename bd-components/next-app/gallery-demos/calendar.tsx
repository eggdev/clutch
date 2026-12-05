"use client"
import { useState } from "react"
import type { DateRange } from "react-day-picker"
import { Calendar } from "@/components/ui/calendar"

// "Today" is fixed so screenshots do not depend on the clock.
const today = new Date(2026, 11, 15)

const label = (date: Date | undefined) =>
  date === undefined ? "none" : `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`

export default function Demo() {
  const [date, setDate] = useState<Date | undefined>(new Date(2026, 11, 10))
  const [range, setRange] = useState<DateRange | undefined>(undefined)
  return (
    <div className="flex items-start gap-8">
      <div className="flex flex-col gap-3">
        <Calendar
          mode="single"
          today={today}
          selected={date}
          onSelect={setDate}
          disabled={{ before: new Date(2026, 11, 3) }}
          className="rounded-md border"
        />
        <p className="text-sm text-muted-foreground">{`Selected: ${label(date)}`}</p>
      </div>
      <div className="flex flex-col gap-3">
        <Calendar
          mode="range"
          today={today}
          numberOfMonths={2}
          selected={range}
          onSelect={setRange}
          className="rounded-md border"
        />
        <p className="text-sm text-muted-foreground">{`Range: ${label(range?.from)} to ${label(range?.to)}`}</p>
      </div>
    </div>
  )
}
