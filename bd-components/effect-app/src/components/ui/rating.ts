import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Icon, Star } from "@/lib/icons"
import { reactTaskCommand } from "@/lib/react-task"
import { cn } from "@/lib/utils"

// Rating: star rating. Each star is a radio. The hover preview is the
// component's own state; the value is the caller's, and a click reports it
// through `onChange`.

const RatingMessage = UiSchema.TaggedEnum({
  /** The pointer entered or left a star: applied a task later (`HoverApplied`), as React renders it. */
  Hovered: { value: Schema.NullOr(Schema.Number) },
  HoverApplied: { value: Schema.NullOr(Schema.Number) },
  Selected: { value: Schema.Number }
})

const HoverTask = reactTaskCommand("RatingHoverTask", { value: Schema.NullOr(Schema.Number) }, ({ value }) =>
  RatingMessage.HoverApplied({ value }))

export const RatingEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.Number }
})

const sizeClasses = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6"
}

const RatingState = Html.component({
  name: "Rating",
  props: Schema.Struct({
    value: Schema.Number,
    max: Schema.Number,
    readonly: Schema.Boolean,
    size: Schema.Literals(["sm", "md", "lg"]),
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ hovered: Schema.NullOr(Schema.Number) }),
  message: RatingMessage,
  events: RatingEvents
}).make({
  init: () => ({ hovered: null }),
  update: {
    // A read-only rating ignores hover and clicks, as the original does.
    Hovered: ($, { value }) => ($.props.readonly ? $.model : $.run(HoverTask.make({ value }))),
    HoverApplied: ($, { value }) => ($.props.readonly ? $.model : $.evolve({ hovered: value })),
    Selected: ($, { value }) => ($.props.readonly ? $.model : $.emit(RatingEvents.ValueChanged({ value })))
  },
  view: (h, model) => {
    const { value, max, readonly, size, className } = h.props
    const hovered = model.hovered
    return h.div
      .attr("class", cn("flex items-center gap-0.5", className))
      .attr("role", "radiogroup")
      .children(
        Array.from({ length: max }, (_, i) => {
          const starValue = i + 1
          const isFilled = hovered !== null ? starValue <= hovered : starValue <= value
          return h.button
            .key(String(i))
            .attr("type", "button")
            .attr("role", "radio")
            .attr("aria-checked", `${starValue === value}`)
            .attr("aria-label", `${starValue} star${starValue !== 1 ? "s" : ""}`)
            .attr("disabled", readonly ? "" : undefined)
            .attr(
              "class",
              cn("transition-colors", !readonly && "cursor-pointer hover:scale-110", readonly && "cursor-default")
            )
            .on("pointerenter", () => RatingMessage.Hovered({ value: starValue }))
            .on("pointerleave", () => RatingMessage.Hovered({ value: null }))
            .on("click", () => RatingMessage.Selected({ value: starValue }))
            .children(
              Icon(h, Star, {
                className: cn(
                  sizeClasses[size],
                  "transition-colors",
                  isFilled ? "fill-amber-400 text-amber-400" : "fill-transparent text-border"
                )
              })
            )
        })
      )
  }
})

export interface RatingOptions<M> {
  readonly value?: number | undefined
  readonly max?: number | undefined
  readonly readonly?: boolean | undefined
  readonly size?: "sm" | "md" | "lg" | undefined
  readonly className?: string | undefined
  readonly key?: string | undefined
  /** `onChange`: the message for a clicked star. */
  readonly onChange?: ((value: number) => M | undefined) | undefined
}

const Rating = <M>(h: Html.H<M>, options: RatingOptions<M> = {}) =>
  RatingState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value ?? 0,
      max: options.max ?? 5,
      readonly: options.readonly ?? false,
      size: options.size ?? "md",
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: { ValueChanged: ({ value }) => options.onChange?.(value) }
  })

export { Rating }
