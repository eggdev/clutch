import "../date-picker-clock"
import "./calendar-props.css"

import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Calendar, type CalendarComponents, type DayModifiers, renderPart } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"

// The react-day-picker props the calendar ports beyond the basics: `animate`,
// `timeZone`, `numerals`, `broadcastCalendar`, `components`, `formatters`,
// `labels`, `modifiers` with `modifiersClassNames` and `modifiersStyles`
// (and `styles`), and the `onDay*` callbacks. "Today" comes from the shared
// fixed clock (2026-12-15, local noon). The React twin is
// next-app/gallery-demos/calendar-props.tsx.

const pad = (n: number) => String(n).padStart(2, "0")
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const yearMonth = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
const flags = (m: DayModifiers) => Object.keys(m).filter((k) => m[k]).join("+") || "-"

const Message = UiSchema.TaggedEnum({
  Logged: { text: Schema.String },
  PickedAuckland: { date: Schema.Any },
  PickedLosAngeles: { date: Schema.Any },
  PickedModifiers: { date: Schema.Any }
})

const cell = "flex flex-col gap-2"
const caption = "text-xs text-muted-foreground"
const note = "text-sm text-muted-foreground"

// `components`: view functions keyed like react-day-picker's component names.
const customComponents: CalendarComponents = {
  Chevron: (h, { orientation, className }) =>
    h.span.attr("class", className).children(orientation === "left" ? "‹" : "›"),
  CaptionLabel: (h, props) =>
    renderPart(h.span, {
      ...props,
      children: props.children.map((child) => (typeof child === "string" ? child.toUpperCase() : child))
    }),
  Day: (h, props) =>
    renderPart(h.td, { ...props, attrs: { ...props.attrs, "data-custom-day": props.modifiers.today ? "today" : "day" } }),
  DayButton: (h, props, dp) =>
    dp.defaults.DayButton(
      h,
      {
        ...props,
        children: [
          ...props.children,
          ...(props.day.date.getDate() % 5 === 0 ? [h.sup.attr("class", "ml-px text-[0.5rem]").children("*")] : [])
        ]
      },
      dp
    ),
  Footer: (h, props) =>
    renderPart(h.div, {
      ...props,
      attrs: { ...props.attrs, class: cn(props.attrs.class, "mt-2 text-xs italic"), "data-custom-footer": "true" }
    }),
  Weekday: (h, props) =>
    renderPart(h.th, {
      ...props,
      children: props.children.map((child) => (typeof child === "string" ? child.slice(0, 1) : child))
    })
}

export default Html.component({
  name: "CalendarPropsDemo",
  model: Schema.Struct({
    log: Schema.Array(Schema.String),
    auckland: Schema.Any,
    losAngeles: Schema.Any,
    booked: Schema.Any
  }),
  message: Message
}).make({
  init: () => ({
    log: [] as ReadonlyArray<string>,
    auckland: undefined as Date | undefined,
    losAngeles: undefined as Date | undefined,
    booked: undefined as Date | undefined
  }),
  update: {
    Logged: ($, { text }) => $.evolve({ log: [...$.model.log, text].slice(-8) }),
    PickedAuckland: ($, { date }) => $.evolve({ auckland: date }),
    PickedLosAngeles: ($, { date }) => $.evolve({ losAngeles: date }),
    PickedModifiers: ($, { date }) => $.evolve({ booked: date })
  },
  view: (h, model) => {
    const log = (text: string) => Message.Logged({ text })
    const auckland = model.auckland as Date | undefined
    const losAngeles = model.losAngeles as Date | undefined
    const booked = model.booked as Date | undefined
    return h.div.class("grid grid-cols-3 items-start gap-6").children(
      h.div.class(cell).children(
        h.p.class(caption).children("animate"),
        Calendar(h, {
          key: "animate",
          id: "cal-animate",
          mode: "single",
          animate: true,
          className: "rounded-md border"
        })
      ),
      h.div.class("col-span-2 flex flex-col gap-2").children(
        h.p.class(caption).children("animate, two months, paged, rtl"),
        Calendar(h, {
          key: "animate-two",
          id: "cal-animate-two",
          mode: "single",
          animate: true,
          numberOfMonths: 2,
          dir: "rtl",
          pagedNavigation: true,
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("timeZone Pacific/Auckland (today is the 16th there)"),
        Calendar(h, {
          key: "tz-auckland",
          id: "cal-tz-auckland",
          mode: "single",
          timeZone: "Pacific/Auckland",
          selected: auckland,
          onSelect: (value) => Message.PickedAuckland({ date: value }),
          className: "rounded-md border"
        }),
        h.p.class(note).children(`Picked: ${auckland === undefined ? "none" : auckland.toISOString()}`)
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("timeZone America/Los_Angeles, week numbers, ISO weeks"),
        Calendar(h, {
          key: "tz-la",
          id: "cal-tz-la",
          mode: "single",
          timeZone: "America/Los_Angeles",
          showWeekNumber: true,
          ISOWeek: true,
          selected: losAngeles,
          onSelect: (value) => Message.PickedLosAngeles({ date: value }),
          className: "rounded-md border"
        }),
        h.p.class(note).children(`Picked: ${losAngeles === undefined ? "none" : losAngeles.toISOString()}`)
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("numerals arab, week numbers"),
        Calendar(h, {
          key: "numerals",
          id: "cal-numerals",
          mode: "single",
          numerals: "arab",
          showWeekNumber: true,
          captionLayout: "dropdown",
          startMonth: new Date(2025, 0, 1),
          endMonth: new Date(2027, 11, 1),
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("broadcastCalendar, week numbers"),
        Calendar(h, {
          key: "broadcast",
          id: "cal-broadcast",
          mode: "single",
          broadcastCalendar: true,
          showWeekNumber: true,
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("broadcastCalendar, no outside days, February"),
        Calendar(h, {
          key: "broadcast-feb",
          id: "cal-broadcast-feb",
          mode: "single",
          broadcastCalendar: true,
          showOutsideDays: false,
          defaultMonth: new Date(2027, 1, 1),
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("components: Chevron, CaptionLabel, Day, DayButton, Footer, Weekday"),
        Calendar(h, {
          key: "components",
          id: "cal-components",
          mode: "single",
          components: customComponents,
          footer: "Every fifth day is starred.",
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("formatters and labels"),
        Calendar(h, {
          key: "formatters",
          id: "cal-formatters",
          mode: "single",
          showWeekNumber: true,
          captionLayout: "dropdown",
          startMonth: new Date(2025, 0, 1),
          endMonth: new Date(2027, 11, 1),
          formatters: {
            formatCaption: (month, _options, dateLib) => dateLib.format(month, "MMM yyyy"),
            formatDay: (date, _options, dateLib) => dateLib.format(date, "dd"),
            formatMonthDropdown: (month, dateLib) => dateLib.format(month, "MMM"),
            formatYearDropdown: (year, dateLib) => dateLib.format(year, "''yy"),
            formatWeekNumber: (weekNumber) => `W${weekNumber}`,
            formatWeekNumberHeader: () => "Wk",
            formatWeekdayName: (weekday, _options, dateLib) => dateLib.format(weekday, "EEE")
          },
          labels: {
            labelDayButton: (date, modifiers, _options, dateLib) =>
              `Pick ${dateLib.format(date, "PP")}${modifiers.selected ? " (chosen)" : ""}`,
            labelGrid: (date, _options, dateLib) => `Grid of ${dateLib.format(date, "LLLL")}`,
            labelMonthDropdown: () => "Month",
            labelYearDropdown: () => "Year",
            labelNav: () => "Months",
            labelNext: () => "Forward one month",
            labelPrevious: () => "Back one month",
            labelWeekday: (date, _options, dateLib) => `Every ${dateLib.format(date, "cccc")}`,
            labelWeekNumber: (weekNumber) => `Calendar week ${weekNumber}`,
            labelWeekNumberHeader: () => "Calendar week"
          },
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("modifiers, modifiersClassNames, modifiersStyles, styles"),
        Calendar(h, {
          key: "modifiers",
          id: "cal-modifiers",
          mode: "single",
          selected: booked,
          onSelect: (value) => Message.PickedModifiers({ date: value }),
          modifiers: {
            booked: [new Date(2026, 11, 10), new Date(2026, 11, 18), new Date(2026, 11, 22)],
            weekend: { dayOfWeek: [0, 6] },
            soon: { from: new Date(2026, 11, 16), to: new Date(2026, 11, 17) },
            eleven: (date) => date.getDate() % 11 === 0,
            never: false
          },
          modifiersClassNames: {
            booked: "rounded-md bg-red-500/20",
            soon: "underline",
            today: "ring-2 ring-blue-500 rounded-md",
            outside: "italic"
          },
          modifiersStyles: {
            booked: { fontWeight: 700, borderWidth: 2, borderStyle: "dashed", borderColor: "rgb(220, 38, 38)" },
            weekend: { color: "rgb(37, 99, 235)" },
            eleven: { opacity: 0.4, zIndex: 3 },
            selected: { outline: "2px solid rgb(22, 163, 74)" }
          },
          styles: {
            weekday: { letterSpacing: 1, textTransform: "uppercase" },
            caption_label: { color: "rgb(147, 51, 234)" },
            nav: { top: 18 }
          },
          style: { background: "rgba(250, 204, 21, 0.12)" },
          className: "rounded-md border"
        }),
        h.p.class(note).children(`Picked: ${booked === undefined ? "none" : iso(booked)}`)
      ),
      h.div.class("flex flex-col gap-2").children(
        h.p.class(caption).children("onDayClick, onDayFocus, onDayBlur, onDayKeyDown, onDayMouseEnter, onDayMouseLeave, onPrevClick, onNextClick"),
        Calendar(h, {
          key: "events",
          id: "cal-events",
          mode: "single",
          onDayClick: (date, modifiers) => log(`click ${iso(date)} ${flags(modifiers)}`),
          onDayFocus: (date, modifiers) => log(`focus ${iso(date)} ${flags(modifiers)}`),
          onDayBlur: (date, modifiers) => log(`blur ${iso(date)} ${flags(modifiers)}`),
          onDayKeyDown: (date, modifiers, event) => log(`keydown ${event.key} ${iso(date)} ${flags(modifiers)}`),
          onDayMouseEnter: (date, modifiers) => log(`enter ${iso(date)} ${flags(modifiers)}`),
          onDayMouseLeave: (date, modifiers) => log(`leave ${iso(date)} ${flags(modifiers)}`),
          onPrevClick: (month) => log(`prev ${yearMonth(month)}`),
          onNextClick: (month) => log(`next ${yearMonth(month)}`),
          onMonthChange: (month) => log(`month ${yearMonth(month)}`),
          className: "rounded-md border"
        }),
        h.ul.attr("id", "event-log").class("min-h-[11rem] text-xs text-muted-foreground").children(
          ...model.log.map((text, index) => h.li.key(`log-${index}-${text}`).children(text))
        )
      )
    )
  }
})
