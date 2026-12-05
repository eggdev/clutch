import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover } from "@/components/ui/popover"
import { CalendarIcon, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Data Range Picker: a single-date picker in a popover (the original, despite
// its name, keeps one `Date` in state and formats it with date-fns `PPP`).

const PickerMessage = UiSchema.TaggedEnum({ Picked: { date: Schema.Any } })

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const ordinal = (n: number) => {
  const rem = n % 100
  if (rem > 20 || rem < 10) {
    if (rem % 10 === 1) return `${n}st`
    if (rem % 10 === 2) return `${n}nd`
    if (rem % 10 === 3) return `${n}rd`
  }
  return `${n}th`
}
/** date-fns `format(date, "PPP")` in en-US: "December 4th, 2026". */
const formatPPP = (d: Date) => `${MONTHS[d.getMonth()]} ${ordinal(d.getDate())}, ${d.getFullYear()}`

const DataRangePickerState = Html.component({
  name: "DataRangePicker",
  props: Schema.Struct({ id: Schema.String }),
  model: Schema.Struct({ date: Schema.optional(Schema.Any) }),
  message: PickerMessage
}).make({
  init: () => ({ date: undefined }),
  update: { Picked: ($, { date }) => $.evolve({ date }) },
  view: (h, model) => {
    const date = model.date as Date | undefined
    const id = h.props.id
    return Popover(h, {
      key: id,
      view: (p) =>
        h.div.style({ display: "contents" }).children(
          p.trigger(
            Button(h, { variant: "outline", className: cn("w-[17.5rem] justify-start text-left font-normal", !date && "text-muted-foreground") })
          ).children(
            Icon(h, CalendarIcon, { className: "mr-2 h-4 w-4" }),
            date ? formatPPP(date) : h.span.children("Pick a date")
          ),
          p.content({ className: "w-auto p-0" })?.children(
            Calendar(h, {
              key: `${id}-calendar`,
              mode: "single",
              selected: date,
              onSelect: (value) => PickerMessage.Picked({ date: value })
            })
          )
        )
    })
  }
})

export interface DataRangePickerOptions {
  /** Tells two pickers in one view apart. */
  readonly key?: string | undefined
}

const DataRangePicker = <M>(h: Html.H<M>, options: DataRangePickerOptions = {}) =>
  DataRangePickerState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { id: h.id("data-range-picker", options.key) }
  })

export { DataRangePicker }
