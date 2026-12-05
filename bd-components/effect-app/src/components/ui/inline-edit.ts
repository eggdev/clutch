import { Effect, Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Check, Icon, Pencil, X } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Inline Edit: click-to-edit text field with confirm/cancel actions.
// Enter confirms, Escape cancels, and the field takes focus when editing starts.

/** `useEffect(() => { if (editing) inputRef.current?.focus() }, [editing])`. */
const FocusOnMount = Mount.make("InlineEditFocusOnMount", { args: {} }, (node: unknown) =>
  Effect.sync(() => {
    if (node instanceof HTMLElement) node.focus()
    return Component.noop
  })
)

const EditMessage = UiSchema.TaggedEnum({
  Edited: {},
  Typed: { value: Schema.String },
  Confirmed: {},
  Cancelled: {}
})

const EditEvents = UiSchema.TaggedEnum({
  Confirmed: { value: Schema.String },
  Cancelled: {}
})

const InlineEditState = Html.component({
  name: "InlineEdit",
  props: Schema.Struct({
    value: Schema.String,
    placeholder: Schema.String,
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String),
    inputClassName: Schema.optional(Schema.String),
    renderValue: Schema.optional(Schema.Any)
  }),
  model: Schema.Struct({ editing: Schema.Boolean, draft: Schema.String }),
  message: EditMessage,
  events: EditEvents
}).make({
  init: ($) => ({ editing: false, draft: $.props.value }),
  update: {
    Edited: ($) => ($.props.disabled ? $.model : $.evolve({ editing: true, draft: $.props.value })),
    Typed: ($, { value }) => $.evolve({ draft: value }),
    Confirmed: ($) => $.evolve({ editing: false }).emit(EditEvents.Confirmed({ value: $.model.draft })),
    Cancelled: ($) => $.evolve({ editing: false, draft: $.props.value }).emit(EditEvents.Cancelled())
  },
  view: (h, model) => {
    const { value, placeholder, disabled, className, inputClassName, renderValue } = h.props
    if (model.editing) {
      return h.div.attr("class", cn("flex items-center gap-1.5", className)).children(
        h.input
          .value(model.draft)
          .attr("placeholder", placeholder)
          .attr(
            "class",
            cn(
              "h-8 min-w-0 flex-1 rounded-lg border border-border bg-background px-2.5 text-sm",
              "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
              "focus-visible:border-foreground focus-visible:outline-none focus-visible:shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
              "transition-shadow duration-base",
              inputClassName
            )
          )
          .on("input", ({ value: next }) => EditMessage.Typed({ value: next }))
          .on("keydown", ({ key }) =>
            key === "Enter" ? EditMessage.Confirmed() : key === "Escape" ? EditMessage.Cancelled() : undefined)
          .onMount(FocusOnMount({})),
        h.button
          .attr("type", "button")
          .attr(
            "class",
            "flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/85"
          )
          .on("click", EditMessage.Confirmed())
          .children(Icon(h, Check, { className: "h-3.5 w-3.5" }), h.span.attr("class", "sr-only").children("Confirm")),
        h.button
          .attr("type", "button")
          .attr(
            "class",
            "flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          )
          .on("click", EditMessage.Cancelled())
          .children(Icon(h, X, { className: "h-3.5 w-3.5" }), h.span.attr("class", "sr-only").children("Cancel"))
      )
    }
    return h.button
      .attr("type", "button")
      .attr("disabled", disabled ? "" : undefined)
      .attr(
        "class",
        cn(
          "group flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-sm",
          "transition-colors hover:bg-secondary",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          disabled && "cursor-not-allowed opacity-60",
          !value && "text-muted-foreground",
          className
        )
      )
      .on("click", EditMessage.Edited())
      .children(
        h.span
          .attr("class", "min-w-0 truncate")
          .children((renderValue ? (renderValue as (h: unknown, value: string) => any)(h, value) : value || placeholder) as any),
        disabled
          ? null
          : Icon(h, Pencil, {
            className: "h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
          })
      )
  }
})

export interface InlineEditOptions<M> {
  /** Tells two fields in one view apart. */
  readonly key?: string | undefined
  readonly value: string
  readonly onConfirm: (value: string) => M | undefined
  readonly onCancel?: (() => M | undefined) | undefined
  /** Default `"Click to edit"`. */
  readonly placeholder?: string | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
  readonly inputClassName?: string | undefined
  /** `renderValue`: builds the shown value with the component's own `h`. */
  readonly renderValue?: ((h: Html.H<never>, value: string) => unknown) | undefined
}

/**
 * ```ts
 * InlineEdit(h, { key: "title", value: model.title, onConfirm: (value) => Message.Renamed({ value }) })
 * ```
 */
const InlineEdit = <M>(h: Html.H<M>, options: InlineEditOptions<M>) =>
  InlineEditState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value,
      placeholder: options.placeholder ?? "Click to edit",
      disabled: options.disabled === true,
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.inputClassName === undefined ? {} : { inputClassName: options.inputClassName }),
      ...(options.renderValue === undefined ? {} : { renderValue: options.renderValue })
    },
    onEmit: {
      Confirmed: ({ value }) => options.onConfirm(value),
      Cancelled: () => options.onCancel?.()
    }
  })

export { InlineEdit }
