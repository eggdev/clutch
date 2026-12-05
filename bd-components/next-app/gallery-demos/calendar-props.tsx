"use client"
import "./date-picker-clock"
import "./calendar-props.css"

import { useEffect, useState } from "react"
import { DayButton, type CustomComponents, type Modifiers } from "react-day-picker"
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"

// The react-day-picker props the calendar passes through beyond the basics:
// `animate`, `timeZone`, `numerals`, `broadcastCalendar`, `components`,
// `formatters`, `labels`, `modifiers` with `modifiersClassNames` and
// `modifiersStyles` (and `styles`), and the `onDay*` callbacks. "Today" comes
// from the shared fixed clock (2026-12-15, local noon). The Effect twin is
// effect-app/src/gallery/demos/calendar-props.ts.

const pad = (n: number) => String(n).padStart(2, "0")
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const yearMonth = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
const flags = (m: Modifiers) => Object.keys(m).filter((k) => m[k]).join("+") || "-"

const cell = "flex flex-col gap-2"
const caption = "text-xs text-muted-foreground"
const note = "text-sm text-muted-foreground"

const customComponents: Partial<CustomComponents> = {
  Chevron: ({ orientation, className }) => <span className={className}>{orientation === "left" ? "‹" : "›"}</span>,
  CaptionLabel: ({ children, ...props }) => (
    <span {...props}>{typeof children === "string" ? children.toUpperCase() : children}</span>
  ),
  Day: ({ day, modifiers, ...props }) => (
    <td {...props} data-custom-day={modifiers.today ? "today" : "day"} />
  ),
  DayButton: ({ day, modifiers, children, ...props }) => (
    <DayButton day={day} modifiers={modifiers} {...props}>
      {children}
      {day.date.getDate() % 5 === 0 ? <sup className="ml-px text-[0.5rem]">*</sup> : null}
    </DayButton>
  ),
  Footer: ({ className, ...props }) => (
    <div {...props} className={cn(className, "mt-2 text-xs italic")} data-custom-footer="true" />
  ),
  Weekday: ({ children, ...props }) => (
    <th {...props}>{typeof children === "string" ? children.slice(0, 1) : children}</th>
  ),
}

// The calendars read "today" from the clock, which is fixed only in the
// browser: drawing them on the server would put the real day in the markup
// and hydration keeps server attributes. Draw them after mount.
export default function Demo() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted ? <Calendars /> : <div />
}

function Calendars() {
  const [log, setLog] = useState<string[]>([])
  const push = (text: string) => setLog((l) => [...l, text].slice(-8))
  const [auckland, setAuckland] = useState<Date | undefined>(undefined)
  const [losAngeles, setLosAngeles] = useState<Date | undefined>(undefined)
  const [booked, setBooked] = useState<Date | undefined>(undefined)
  return (
    <div className="grid grid-cols-3 items-start gap-6">
      <div className={cell}>
        <p className={caption}>animate</p>
        <Calendar id="cal-animate" mode="single" animate className="rounded-md border" />
      </div>
      <div className="col-span-2 flex flex-col gap-2">
        <p className={caption}>animate, two months, paged, rtl</p>
        <Calendar
          id="cal-animate-two"
          mode="single"
          animate
          numberOfMonths={2}
          dir="rtl"
          pagedNavigation
          className="rounded-md border"
        />
      </div>
      <div className={cell}>
        <p className={caption}>timeZone Pacific/Auckland (today is the 16th there)</p>
        <Calendar
          id="cal-tz-auckland"
          mode="single"
          timeZone="Pacific/Auckland"
          selected={auckland}
          onSelect={setAuckland}
          className="rounded-md border"
        />
        <p className={note}>{`Picked: ${auckland === undefined ? "none" : auckland.toISOString()}`}</p>
      </div>
      <div className={cell}>
        <p className={caption}>timeZone America/Los_Angeles, week numbers, ISO weeks</p>
        <Calendar
          id="cal-tz-la"
          mode="single"
          timeZone="America/Los_Angeles"
          showWeekNumber
          ISOWeek
          selected={losAngeles}
          onSelect={setLosAngeles}
          className="rounded-md border"
        />
        <p className={note}>{`Picked: ${losAngeles === undefined ? "none" : losAngeles.toISOString()}`}</p>
      </div>
      <div className={cell}>
        <p className={caption}>numerals arab, week numbers</p>
        <Calendar
          id="cal-numerals"
          mode="single"
          numerals="arab"
          showWeekNumber
          captionLayout="dropdown"
          startMonth={new Date(2025, 0, 1)}
          endMonth={new Date(2027, 11, 1)}
          className="rounded-md border"
        />
      </div>
      <div className={cell}>
        <p className={caption}>broadcastCalendar, week numbers</p>
        <Calendar id="cal-broadcast" mode="single" broadcastCalendar showWeekNumber className="rounded-md border" />
      </div>
      <div className={cell}>
        <p className={caption}>broadcastCalendar, no outside days, February</p>
        <Calendar
          id="cal-broadcast-feb"
          mode="single"
          broadcastCalendar
          showOutsideDays={false}
          defaultMonth={new Date(2027, 1, 1)}
          className="rounded-md border"
        />
      </div>
      <div className={cell}>
        <p className={caption}>components: Chevron, CaptionLabel, Day, DayButton, Footer, Weekday</p>
        <Calendar
          id="cal-components"
          mode="single"
          components={customComponents}
          footer="Every fifth day is starred."
          className="rounded-md border"
        />
      </div>
      <div className={cell}>
        <p className={caption}>formatters and labels</p>
        <Calendar
          id="cal-formatters"
          mode="single"
          showWeekNumber
          captionLayout="dropdown"
          startMonth={new Date(2025, 0, 1)}
          endMonth={new Date(2027, 11, 1)}
          formatters={{
            formatCaption: (month, _options, dateLib) => dateLib!.format(month, "MMM yyyy"),
            formatDay: (date, _options, dateLib) => dateLib!.format(date, "dd"),
            formatMonthDropdown: (month, dateLib) => dateLib!.format(month, "MMM"),
            formatYearDropdown: (year, dateLib) => dateLib!.format(year, "''yy"),
            formatWeekNumber: (weekNumber) => `W${weekNumber}`,
            formatWeekNumberHeader: () => "Wk",
            formatWeekdayName: (weekday, _options, dateLib) => dateLib!.format(weekday, "EEE"),
          }}
          labels={{
            labelDayButton: (date, modifiers, _options, dateLib) =>
              `Pick ${dateLib!.format(date, "PP")}${modifiers.selected ? " (chosen)" : ""}`,
            labelGrid: (date, _options, dateLib) => `Grid of ${dateLib!.format(date, "LLLL")}`,
            labelMonthDropdown: () => "Month",
            labelYearDropdown: () => "Year",
            labelNav: () => "Months",
            labelNext: () => "Forward one month",
            labelPrevious: () => "Back one month",
            labelWeekday: (date, _options, dateLib) => `Every ${dateLib!.format(date, "cccc")}`,
            labelWeekNumber: (weekNumber) => `Calendar week ${weekNumber}`,
            labelWeekNumberHeader: () => "Calendar week",
          }}
          className="rounded-md border"
        />
      </div>
      <div className={cell}>
        <p className={caption}>modifiers, modifiersClassNames, modifiersStyles, styles</p>
        <Calendar
          id="cal-modifiers"
          mode="single"
          selected={booked}
          onSelect={setBooked}
          modifiers={{
            booked: [new Date(2026, 11, 10), new Date(2026, 11, 18), new Date(2026, 11, 22)],
            weekend: { dayOfWeek: [0, 6] },
            soon: { from: new Date(2026, 11, 16), to: new Date(2026, 11, 17) },
            eleven: (date: Date) => date.getDate() % 11 === 0,
            never: false,
          }}
          modifiersClassNames={{
            booked: "rounded-md bg-red-500/20",
            soon: "underline",
            today: "ring-2 ring-blue-500 rounded-md",
            outside: "italic",
          }}
          modifiersStyles={{
            booked: { fontWeight: 700, borderWidth: 2, borderStyle: "dashed", borderColor: "rgb(220, 38, 38)" },
            weekend: { color: "rgb(37, 99, 235)" },
            eleven: { opacity: 0.4, zIndex: 3 },
            selected: { outline: "2px solid rgb(22, 163, 74)" },
          }}
          styles={{
            weekday: { letterSpacing: 1, textTransform: "uppercase" },
            caption_label: { color: "rgb(147, 51, 234)" },
            nav: { top: 18 },
          }}
          style={{ background: "rgba(250, 204, 21, 0.12)" }}
          className="rounded-md border"
        />
        <p className={note}>{`Picked: ${booked === undefined ? "none" : iso(booked)}`}</p>
      </div>
      <div className="flex flex-col gap-2">
        <p className={caption}>
          onDayClick, onDayFocus, onDayBlur, onDayKeyDown, onDayMouseEnter, onDayMouseLeave, onPrevClick, onNextClick
        </p>
        <Calendar
          id="cal-events"
          mode="single"
          onDayClick={(date, modifiers) => push(`click ${iso(date)} ${flags(modifiers)}`)}
          onDayFocus={(date, modifiers) => push(`focus ${iso(date)} ${flags(modifiers)}`)}
          onDayBlur={(date, modifiers) => push(`blur ${iso(date)} ${flags(modifiers)}`)}
          onDayKeyDown={(date, modifiers, event) => push(`keydown ${event.key} ${iso(date)} ${flags(modifiers)}`)}
          onDayMouseEnter={(date, modifiers) => push(`enter ${iso(date)} ${flags(modifiers)}`)}
          onDayMouseLeave={(date, modifiers) => push(`leave ${iso(date)} ${flags(modifiers)}`)}
          onPrevClick={(month) => push(`prev ${yearMonth(month)}`)}
          onNextClick={(month) => push(`next ${yearMonth(month)}`)}
          onMonthChange={(month) => push(`month ${yearMonth(month)}`)}
          className="rounded-md border"
        />
        <ul id="event-log" className="min-h-[11rem] text-xs text-muted-foreground">
          {log.map((text, index) => (
            <li key={`log-${index}-${text}`}>{text}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}
