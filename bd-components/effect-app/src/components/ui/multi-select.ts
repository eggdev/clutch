import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Check, ChevronDown, Icon, X } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Multi Select: dropdown with multiple selection. `value` is the caller's
// (controlled); the component reports `onChange` and keeps only `open`.

export interface MultiSelectOption {
  readonly label: string
  readonly value: string
}

const MultiSelectMessage = UiSchema.TaggedEnum({
  Pressed: {},
  ClickedOutside: {},
  Toggled: { value: Schema.String },
  Removed: { value: Schema.String }
})

const MultiSelectEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.Array(Schema.String) }
})

/**
 * `document.addEventListener("mousedown", ...)`: a press outside the root
 * closes the list.
 */
const OutsideMouseDown = Mount.makeStream("MultiSelectOutside", { args: {} }, (node: unknown) =>
  Stream.callback<typeof MultiSelectMessage.Type>((queue) =>
    Effect.gen(function*() {
      if (!(node instanceof Node)) return
      const onMouseDown = (event: MouseEvent) => {
        if (!(event.target instanceof Node && node.contains(event.target))) {
          Queue.offerUnsafe(queue, MultiSelectMessage.ClickedOutside())
        }
      }
      yield* Effect.acquireRelease(
        Effect.sync(() => document.addEventListener("mousedown", onMouseDown)),
        () => Effect.sync(() => document.removeEventListener("mousedown", onMouseDown))
      )
    })
  )
)

const MultiSelectState = Html.component({
  name: "MultiSelect",
  props: Schema.Struct({
    options: Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.String })),
    value: Schema.Array(Schema.String),
    placeholder: Schema.String,
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String)
  }),
  // `skip`: the X inside a chip stops the click from reaching the button
  // (`e.stopPropagation()`), and both handlers see the same click here.
  model: Schema.Struct({ open: Schema.Boolean, skip: Schema.Boolean }),
  message: MultiSelectMessage,
  events: MultiSelectEvents
}).make({
  init: () => ({ open: false, skip: false }),
  update: {
    Pressed: ($) =>
      $.model.skip
        ? $.evolve({ skip: false })
        : $.props.disabled
        ? $.model
        : $.evolve({ open: !$.model.open }),
    ClickedOutside: ($) => ($.model.open ? $.evolve({ open: false }) : $.model),
    Toggled: ($, { value }) =>
      $.emit(
        MultiSelectEvents.Changed({
          value: $.props.value.includes(value) ? $.props.value.filter((v) => v !== value) : [...$.props.value, value]
        })
      ),
    Removed: ($, { value }) =>
      $.evolve({ skip: true }).emit(MultiSelectEvents.Changed({ value: $.props.value.filter((v) => v !== value) }))
  },
  view: (h, model) => {
    const { options, value, placeholder, disabled, className } = h.props
    const open = model.open
    const selected = options.filter((o) => value.includes(o.value))
    return h.div
      .attr("class", cn("relative w-full", className))
      .onMount(OutsideMouseDown({}))
      .children(
        h.button
          .attr("type", "button")
          .attr("disabled", disabled ? "" : undefined)
          .attr(
            "class",
            cn(
              "flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-[0.625rem] border border-border bg-background px-3 py-2 text-sm",
              "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
              "transition duration-base hover:border-foreground/30",
              open && "border-foreground shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
              "disabled:cursor-not-allowed disabled:opacity-70",
              "text-left"
            )
          )
          .on("click", MultiSelectMessage.Pressed())
          .children(
            h.div.attr("class", "flex flex-1 flex-wrap gap-1").children(
              selected.length > 0
                ? selected.map((option) =>
                  h.span
                    .key(option.label)
                    .attr(
                      "class",
                      "inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                    )
                    .children(
                      option.label,
                      Icon(h, X, { className: "h-3 w-3 cursor-pointer hover:text-primary/60" }).on(
                        "click",
                        MultiSelectMessage.Removed({ value: option.value })
                      )
                    )
                )
                : [h.span.key("placeholder").attr("class", "text-muted-foreground").children(placeholder)]
            ),
            Icon(h, ChevronDown, {
              className: cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")
            })
          ),
        open
          ? h.div
            .key("list")
            .attr(
              "class",
              "absolute z-50 mt-1 w-full rounded-[0.75rem] bg-popover p-1.5 shadow-[0_0.25rem_1rem_0_oklch(0_0_0/0.08),0_0_0_0.0625rem_oklch(0_0_0/0.06)]"
            )
            .children(
              options.map((option) => {
                const on = value.includes(option.value)
                return h.button
                  .key(option.value)
                  .attr("type", "button")
                  .attr("class", "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-secondary")
                  .on("click", MultiSelectMessage.Toggled({ value: option.value }))
                  .children(
                    h.div
                      .attr(
                        "class",
                        cn(
                          "flex h-4 w-4 items-center justify-center rounded-[0.25rem] border border-border transition-colors",
                          on && "bg-primary border-primary"
                        )
                      )
                      .children(on ? Icon(h, Check, { className: "h-3 w-3 text-primary-foreground" }) : null),
                    h.span.attr("class", on ? "text-foreground" : "text-muted-foreground").children(option.label)
                  )
              })
            )
          : null
      )
  }
})

export interface MultiSelectOptions<M> {
  /** Tells two selects in one view apart. */
  readonly key?: string | undefined
  readonly options: ReadonlyArray<MultiSelectOption>
  readonly value?: ReadonlyArray<string> | undefined
  readonly onChange?: ((value: Array<string>) => M | undefined) | undefined
  /** Default `"Select options..."`. */
  readonly placeholder?: string | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * ```ts
 * MultiSelect(h, { options, value: model.value, onChange: (value) => Message.Changed({ value }) })
 * ```
 */
const MultiSelect = <M>(h: Html.H<M>, options: MultiSelectOptions<M>) =>
  MultiSelectState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      options: options.options,
      value: options.value ?? [],
      placeholder: options.placeholder ?? "Select options...",
      disabled: options.disabled === true,
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: { Changed: ({ value }) => options.onChange?.([...value]) }
  })

export { MultiSelect }
