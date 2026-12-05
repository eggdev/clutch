import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Calendar, type DateRange } from "@/components/ui/calendar"

// "Today" is fixed so screenshots do not depend on the clock.
const today = new Date(2026, 11, 15)

const label = (date: Date | undefined) =>
  date === undefined ? "none" : `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`

const Message = UiSchema.TaggedEnum({
  PickedDate: { date: Schema.Any },
  PickedRange: { range: Schema.Any }
})

export default Html.component({
  name: "CalendarDemo",
  model: Schema.Struct({ date: Schema.Any, range: Schema.Any }),
  message: Message
}).make({
  init: () => ({ date: new Date(2026, 11, 10) as Date | undefined, range: undefined as DateRange | undefined }),
  update: {
    PickedDate: ($, { date }) => $.evolve({ date }),
    PickedRange: ($, { range }) => $.evolve({ range })
  },
  view: (h, model) => {
    const date = model.date as Date | undefined
    const range = model.range as DateRange | undefined
    return h.div.class("flex items-start gap-8").children(
      h.div.class("flex flex-col gap-3").children(
        Calendar(h, {
          key: "single",
          mode: "single",
          today,
          selected: date,
          onSelect: (value) => Message.PickedDate({ date: value }),
          disabled: { before: new Date(2026, 11, 3) },
          className: "rounded-md border"
        }),
        h.p.class("text-sm text-muted-foreground").children(`Selected: ${label(date)}`)
      ),
      h.div.class("flex flex-col gap-3").children(
        Calendar(h, {
          key: "range",
          mode: "range",
          today,
          numberOfMonths: 2,
          selected: range,
          onSelect: (value) => Message.PickedRange({ range: value }),
          className: "rounded-md border"
        }),
        h.p.class("text-sm text-muted-foreground").children(`Range: ${label(range?.from)} to ${label(range?.to)}`)
      )
    )
  }
})
