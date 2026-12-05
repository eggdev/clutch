import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Time Picker: HH:MM time input with AM/PM toggle. Uncontrolled: `value` is
// only the initial time, as in the original (it seeds `useState`).

const Period = Schema.Literals(["AM", "PM"])

const TimeMessage = UiSchema.TaggedEnum({
  TypedHours: { value: Schema.String },
  TypedMinutes: { value: Schema.String },
  TogglePeriod: {}
})

const TimeEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String }
})

const emitted = (hours: number, minutes: number, period: "AM" | "PM") => {
  let hour24 = hours % 12
  if (period === "PM") hour24 += 12
  return `${String(hour24).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
}

const parseInt10 = (value: string) => Number.parseInt(value, 10)

const TimePickerState = Html.component({
  name: "TimePicker",
  props: Schema.Struct({
    value: Schema.String,
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ hours: Schema.Number, minutes: Schema.Number, period: Period }),
  message: TimeMessage,
  events: TimeEvents
}).make({
  init: ($) => {
    const value = $.props.value
    const num = parseInt10(value.split(":")[0] ?? "")
    const minutes = parseInt10(value.split(":")[1] ?? "0")
    return {
      hours: num > 12 ? num - 12 : num === 0 ? 12 : num,
      minutes,
      period: parseInt10(value.split(":")[0] ?? "12") >= 12 ? "PM" as const : "AM" as const
    }
  },
  update: {
    TypedHours: ($, { value }) => {
      const hours = Math.max(1, Math.min(12, parseInt10(value) || 1))
      return $.evolve({ hours }).emit(TimeEvents.Changed({ value: emitted(hours, $.model.minutes, $.model.period) }))
    },
    TypedMinutes: ($, { value }) => {
      const minutes = Math.max(0, Math.min(59, parseInt10(value) || 0))
      return $.evolve({ minutes }).emit(TimeEvents.Changed({ value: emitted($.model.hours, minutes, $.model.period) }))
    },
    TogglePeriod: ($) => {
      if ($.props.disabled) return $.model
      const period = $.model.period === "AM" ? "PM" as const : "AM" as const
      return $.evolve({ period }).emit(TimeEvents.Changed({ value: emitted($.model.hours, $.model.minutes, period) }))
    }
  },
  view: (h, model) => {
    const { disabled, className } = h.props
    const field = "w-8 bg-transparent text-center text-sm font-medium text-foreground outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
    return h.div
      .attr(
        "class",
        cn(
          "inline-flex items-center gap-1 rounded-[0.625rem] border border-border bg-background px-3",
          "h-10 shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
          "focus-within:border-foreground focus-within:shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
          "transition-shadow duration-base",
          disabled && "cursor-not-allowed opacity-60",
          className
        )
      )
      .children(
        h.input
          .attr("type", "number")
          .attr("min", "1")
          .attr("max", "12")
          .value(String(model.hours).padStart(2, "0"))
          .attr("disabled", disabled ? "" : undefined)
          .attr("class", field)
          .on("input", ({ value }) => TimeMessage.TypedHours({ value })),
        h.span.attr("class", "text-sm font-medium text-muted-foreground").children(":"),
        h.input
          .attr("type", "number")
          .attr("min", "0")
          .attr("max", "59")
          .value(String(model.minutes).padStart(2, "0"))
          .attr("disabled", disabled ? "" : undefined)
          .attr("class", field)
          .on("input", ({ value }) => TimeMessage.TypedMinutes({ value })),
        h.button
          .attr("type", "button")
          .attr("disabled", disabled ? "" : undefined)
          .attr(
            "class",
            "ml-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none"
          )
          .on("click", TimeMessage.TogglePeriod())
          .children(model.period)
      )
  }
})

export interface TimePickerOptions<M> {
  /** Tells two pickers in one view apart. */
  readonly key?: string | undefined
  /** The initial time, `HH:MM` in 24 hours. Default `"12:00"`. */
  readonly value?: string | undefined
  readonly onChange?: ((value: string) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
}

const TimePicker = <M>(h: Html.H<M>, options: TimePickerOptions<M> = {}) =>
  TimePickerState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value ?? "12:00",
      disabled: options.disabled === true,
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: { Changed: ({ value }) => options.onChange?.(value) }
  })

export { TimePicker }
