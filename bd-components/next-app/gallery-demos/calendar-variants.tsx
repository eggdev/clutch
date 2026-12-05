"use client"
import { useState } from "react"
import type { DateRange } from "react-day-picker"
import { fr } from "date-fns/locale/fr"
import { ja } from "date-fns/locale/ja"
import { Calendar } from "@/components/ui/calendar"

// Every react-day-picker mode and prop the shadcn calendar passes through.
// "Today" is fixed so screenshots do not depend on the clock.
const today = new Date(2026, 11, 15)

const label = (date: Date | undefined) =>
  date === undefined ? "none" : `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`

const cell = "flex flex-col gap-2"
const caption = "text-xs text-muted-foreground"

export default function Demo() {
  const [dates, setDates] = useState<Date[] | undefined>([new Date(2026, 11, 3), new Date(2026, 11, 10)])
  const [range, setRange] = useState<DateRange | undefined>(undefined)
  const [single, setSingle] = useState<Date | undefined>(undefined)
  return (
    <div className="grid grid-cols-3 items-start gap-6">
      <div className={cell}>
        <p className={caption}>multiple, min 2, max 3, Sundays disabled</p>
        <Calendar
          mode="multiple"
          today={today}
          min={2}
          max={3}
          selected={dates}
          onSelect={setDates}
          disabled={{ dayOfWeek: [0] }}
          className="rounded-md border"
        />
        <p className="text-sm text-muted-foreground">{`Selected: ${(dates ?? []).map(label).join(", ") || "none"}`}</p>
      </div>
      <div className={cell}>
        <p className={caption}>range, min 3, max 6</p>
        <Calendar
          mode="range"
          today={today}
          min={3}
          max={6}
          selected={range}
          onSelect={setRange}
          className="rounded-md border"
        />
        <p className="text-sm text-muted-foreground">{`Range: ${label(range?.from)} to ${label(range?.to)}`}</p>
      </div>
      <div className={cell}>
        <p className={caption}>single, required, start and end month</p>
        <Calendar
          mode="single"
          today={today}
          required
          selected={single}
          onSelect={setSingle}
          startMonth={new Date(2026, 10, 1)}
          endMonth={new Date(2027, 0, 1)}
          className="rounded-md border"
        />
        <p className="text-sm text-muted-foreground">{`Selected: ${label(single)}`}</p>
      </div>
      <div className={cell}>
        <p className={caption}>captionLayout dropdown</p>
        <Calendar
          mode="single"
          today={today}
          captionLayout="dropdown"
          startMonth={new Date(2024, 5, 1)}
          endMonth={new Date(2027, 4, 1)}
          defaultMonth={new Date(2026, 2, 1)}
          className="rounded-md border"
        />
      </div>
      <div className={cell}>
        <p className={caption}>captionLayout dropdown-months</p>
        <Calendar
          mode="single"
          today={today}
          captionLayout="dropdown-months"
          startMonth={new Date(2026, 1, 1)}
          endMonth={new Date(2026, 9, 1)}
          className="rounded-md border"
        />
      </div>
      <div className={cell}>
        <p className={caption}>captionLayout dropdown-years, default range</p>
        <Calendar mode="single" today={today} captionLayout="dropdown-years" className="rounded-md border" />
      </div>
      <div className={cell}>
        <p className={caption}>ISO weeks, week numbers, fixed weeks</p>
        <Calendar mode="single" today={today} ISOWeek showWeekNumber fixedWeeks className="rounded-md border" />
      </div>
      <div className={cell}>
        <p className={caption}>locale fr, week numbers, footer</p>
        <Calendar
          mode="single"
          today={today}
          locale={fr}
          showWeekNumber
          footer="Choisissez un jour."
          className="rounded-md border"
        />
      </div>
      <div className={cell}>
        <p className={caption}>locale ja, dropdown (year first)</p>
        <Calendar
          mode="single"
          today={today}
          locale={ja}
          captionLayout="dropdown"
          startMonth={new Date(2025, 0, 1)}
          endMonth={new Date(2027, 11, 1)}
          className="rounded-md border"
        />
      </div>
      <div className="col-span-2 flex flex-col gap-2">
        <p className={caption}>two months, fixed weeks, disabled matchers, hidden, footer</p>
        <Calendar
          mode="single"
          today={today}
          numberOfMonths={2}
          fixedWeeks
          disabled={[
            { dayOfWeek: [6] },
            new Date(2026, 11, 24),
            [new Date(2026, 11, 28), new Date(2026, 11, 29)],
            { from: new Date(2027, 0, 11), to: new Date(2027, 0, 13) },
            { before: new Date(2026, 11, 3) },
            (date: Date) => date.getMonth() === 0 && date.getDate() === 20,
          ]}
          hidden={{ after: new Date(2027, 0, 28) }}
          footer={<span>Weekends and some days are off.</span>}
          className="rounded-md border"
        />
      </div>
      <div className={cell}>
        <p className={caption}>rtl, navLayout around</p>
        <Calendar
          mode="single"
          today={today}
          dir="rtl"
          navLayout="around"
          showWeekNumber
          className="rounded-md border"
        />
      </div>
    </div>
  )
}
