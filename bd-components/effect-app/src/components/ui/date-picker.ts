import type { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover } from "@/components/ui/popover"
import { CalendarIcon, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Date Picker: calendar popover triggered by button

export interface DatePickerOptions<M> {
  /** Tells two pickers in one view apart. */
  readonly key?: string | undefined
  readonly value?: Date | undefined
  readonly onChange?: ((date: Date | undefined) => M | undefined) | undefined
  /** Default `"Pick a date"`. */
  readonly placeholder?: string | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
}

const DatePicker = <M>(h: Html.H<M>, options: DatePickerOptions<M> = {}) => {
  const { key = "date-picker", value, onChange, placeholder = "Pick a date", disabled, className } = options
  const formatted = value
    ? value.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
    : null

  const triggerClass = cn("w-full justify-start text-left font-normal", !value && "text-muted-foreground", className)

  return Popover(h, {
    key,
    align: "start",
    view: (p) =>
      h.div.style({ display: "contents" }).children(
        p.trigger(
          Button(h, { variant: "secondary", ...(disabled === true ? { disabled: true } : {}), className: triggerClass }),
          { disabled }
        ).children(Icon(h, CalendarIcon, { className: "mr-2 h-4 w-4" }), formatted ?? placeholder),
        p.content({ className: "w-auto p-0" })?.children(
          Calendar(h, {
            key: `${key}-calendar`,
            mode: "single",
            selected: value,
            // Without `onSelect` react-day-picker keeps the selection itself.
            ...(onChange === undefined ? {} : { onSelect: (date: unknown) => onChange(date as Date | undefined) })
          })
        )
      )
  })
}

export { DatePicker }
