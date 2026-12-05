import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { fr } from "date-fns/locale/fr"
import { ja } from "date-fns/locale/ja"

import { Calendar, type DateRange } from "@/components/ui/calendar"

// Every react-day-picker mode and prop the shadcn calendar passes through.
// "Today" is fixed so screenshots do not depend on the clock.
const today = new Date(2026, 11, 15)

const label = (date: Date | undefined) =>
  date === undefined ? "none" : `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`

const Message = UiSchema.TaggedEnum({
  PickedMultiple: { dates: Schema.Any },
  PickedRange: { range: Schema.Any },
  PickedSingle: { date: Schema.Any }
})

const cell = "flex flex-col gap-2"
const caption = "text-xs text-muted-foreground"

export default Html.component({
  name: "CalendarVariantsDemo",
  model: Schema.Struct({ dates: Schema.Any, range: Schema.Any, single: Schema.Any }),
  message: Message
}).make({
  init: () => ({
    dates: [new Date(2026, 11, 3), new Date(2026, 11, 10)] as Array<Date> | undefined,
    range: undefined as DateRange | undefined,
    single: undefined as Date | undefined
  }),
  update: {
    PickedMultiple: ($, { dates }) => $.evolve({ dates }),
    PickedRange: ($, { range }) => $.evolve({ range }),
    PickedSingle: ($, { date }) => $.evolve({ single: date })
  },
  view: (h, model) => {
    const dates = model.dates as Array<Date> | undefined
    const range = model.range as DateRange | undefined
    const single = model.single as Date | undefined
    return h.div.class("grid grid-cols-3 items-start gap-6").children(
      h.div.class(cell).children(
        h.p.class(caption).children("multiple, min 2, max 3, Sundays disabled"),
        Calendar(h, {
          key: "multiple",
          mode: "multiple",
          today,
          min: 2,
          max: 3,
          selected: dates,
          onSelect: (value) => Message.PickedMultiple({ dates: value }),
          disabled: { dayOfWeek: [0] },
          className: "rounded-md border"
        }),
        h.p.class("text-sm text-muted-foreground").children(`Selected: ${(dates ?? []).map(label).join(", ") || "none"}`)
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("range, min 3, max 6"),
        Calendar(h, {
          key: "range",
          mode: "range",
          today,
          min: 3,
          max: 6,
          selected: range,
          onSelect: (value) => Message.PickedRange({ range: value }),
          className: "rounded-md border"
        }),
        h.p.class("text-sm text-muted-foreground").children(`Range: ${label(range?.from)} to ${label(range?.to)}`)
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("single, required, start and end month"),
        Calendar(h, {
          key: "bounded",
          mode: "single",
          today,
          required: true,
          selected: single,
          onSelect: (value) => Message.PickedSingle({ date: value }),
          startMonth: new Date(2026, 10, 1),
          endMonth: new Date(2027, 0, 1),
          className: "rounded-md border"
        }),
        h.p.class("text-sm text-muted-foreground").children(`Selected: ${label(single)}`)
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("captionLayout dropdown"),
        Calendar(h, {
          key: "dropdown",
          mode: "single",
          today,
          captionLayout: "dropdown",
          startMonth: new Date(2024, 5, 1),
          endMonth: new Date(2027, 4, 1),
          defaultMonth: new Date(2026, 2, 1),
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("captionLayout dropdown-months"),
        Calendar(h, {
          key: "dropdown-months",
          mode: "single",
          today,
          captionLayout: "dropdown-months",
          startMonth: new Date(2026, 1, 1),
          endMonth: new Date(2026, 9, 1),
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("captionLayout dropdown-years, default range"),
        Calendar(h, {
          key: "dropdown-years",
          mode: "single",
          today,
          captionLayout: "dropdown-years",
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("ISO weeks, week numbers, fixed weeks"),
        Calendar(h, {
          key: "iso",
          mode: "single",
          today,
          ISOWeek: true,
          showWeekNumber: true,
          fixedWeeks: true,
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("locale fr, week numbers, footer"),
        Calendar(h, {
          key: "fr",
          mode: "single",
          today,
          locale: fr,
          showWeekNumber: true,
          footer: "Choisissez un jour.",
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("locale ja, dropdown (year first)"),
        Calendar(h, {
          key: "ja",
          mode: "single",
          today,
          locale: ja,
          captionLayout: "dropdown",
          startMonth: new Date(2025, 0, 1),
          endMonth: new Date(2027, 11, 1),
          className: "rounded-md border"
        })
      ),
      h.div.class("col-span-2 flex flex-col gap-2").children(
        h.p.class(caption).children("two months, fixed weeks, disabled matchers, hidden, footer"),
        Calendar(h, {
          key: "matchers",
          mode: "single",
          today,
          numberOfMonths: 2,
          fixedWeeks: true,
          disabled: [
            { dayOfWeek: [6] },
            new Date(2026, 11, 24),
            [new Date(2026, 11, 28), new Date(2026, 11, 29)],
            { from: new Date(2027, 0, 11), to: new Date(2027, 0, 13) },
            { before: new Date(2026, 11, 3) },
            (date) => date.getMonth() === 0 && date.getDate() === 20
          ],
          hidden: { after: new Date(2027, 0, 28) },
          footer: (f) => f.span.children("Weekends and some days are off."),
          className: "rounded-md border"
        })
      ),
      h.div.class(cell).children(
        h.p.class(caption).children("rtl, navLayout around"),
        Calendar(h, {
          key: "rtl",
          mode: "single",
          today,
          dir: "rtl",
          navLayout: "around",
          showWeekNumber: true,
          className: "rounded-md border"
        })
      )
    )
  }
})
