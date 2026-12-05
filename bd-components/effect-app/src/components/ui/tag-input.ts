import { Effect, Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Icon, X } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Tag Input: input for adding/removing tags. Enter or a comma adds the typed
// tag, Backspace on an empty field removes the last one, leaving the field
// adds what is typed. `value` is the tags: the component only reports
// `onChange`.

/** `onClick={() => inputRef.current?.focus()}` on the box; a tag's remove button stops the click. */
const FocusInputOnClick = Mount.make("TagInputFocusOnClick", { args: {} }, (node: unknown) =>
  Effect.gen(function*() {
    if (!(node instanceof HTMLElement)) return Component.noop
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("button") !== null) return
      node.querySelector("input")?.focus()
    }
    yield* Effect.acquireRelease(
      Effect.sync(() => node.addEventListener("click", onClick)),
      () => Effect.sync(() => node.removeEventListener("click", onClick))
    )
    return yield* Effect.never
  }).pipe(Effect.scoped)
)

const TagMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Added: {},
  Removed: { tag: Schema.String },
  RemovedLast: {}
})

const TagEvents = UiSchema.TaggedEnum({
  Changed: { tags: Schema.Array(Schema.String) }
})

const TagInputState = Html.component({
  name: "TagInput",
  props: Schema.Struct({
    value: Schema.Array(Schema.String),
    placeholder: Schema.String,
    maxTags: Schema.optional(Schema.Number),
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String),
    attrs: Schema.Record(Schema.String, Schema.String)
  }),
  model: Schema.Struct({ input: Schema.String }),
  message: TagMessage,
  events: TagEvents
}).make({
  init: () => ({ input: "" }),
  update: {
    Typed: ($, { value }) => $.evolve({ input: value }),
    Added: ($) => {
      const trimmed = $.model.input.trim()
      const { value, maxTags } = $.props
      if (trimmed && !value.includes(trimmed) && (!maxTags || value.length < maxTags)) {
        return $.evolve({ input: "" }).emit(TagEvents.Changed({ tags: [...value, trimmed] }))
      }
      return $.model
    },
    Removed: ($, { tag }) => $.emit(TagEvents.Changed({ tags: $.props.value.filter((t) => t !== tag) })),
    RemovedLast: ($) => {
      const { value } = $.props
      return value.length > 0 ? $.emit(TagEvents.Changed({ tags: value.slice(0, -1) })) : $.model
    }
  },
  view: (h, model) => {
    const { value, placeholder, maxTags, disabled, className, attrs } = h.props
    const input = Object.entries(attrs).reduce(
      (builder, [name, v]) => builder.attr(name, v),
      h.input
        .value(model.input)
        .attr("class", "flex-1 min-w-[7.5rem] bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed")
        .attr("placeholder", value.length === 0 ? placeholder : undefined)
        .attr("disabled", disabled || (maxTags !== undefined && value.length >= maxTags) ? "" : undefined)
        .on("input", ({ value: next }) => TagMessage.Typed({ value: next }))
        .on(
          "keydown",
          ({ key }) =>
            key === "Enter" || key === ","
              ? TagMessage.Added()
              : key === "Backspace" && !model.input && value.length > 0
              ? TagMessage.RemovedLast()
              : undefined,
          { preventDefault: true }
        )
        .on("blur", () => TagMessage.Added())
    )
    return h.div
      .attr(
        "class",
        cn(
          "flex min-h-10 w-full flex-wrap gap-1.5 rounded-[0.625rem] border border-border bg-background px-3 py-2",
          "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
          "transition duration-base focus-within:border-foreground focus-within:shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
          "cursor-text",
          disabled && "opacity-70 cursor-not-allowed",
          className
        )
      )
      .onMount(FocusInputOnClick({}))
      .children(
        ...value.map((tag) =>
          h.span
            .key(tag)
            .attr("class", "inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary")
            .children(
              tag,
              disabled
                ? null
                : h.button
                  .attr("type", "button")
                  .attr("class", "text-primary/60 hover:text-primary")
                  .on("click", TagMessage.Removed({ tag }))
                  .children(Icon(h, X, { className: "h-3 w-3" }))
            )
        ),
        input
      )
  }
})

export interface TagInputOptions<M> {
  /** Tells two inputs in one view apart. */
  readonly key?: string | undefined
  readonly value?: ReadonlyArray<string> | undefined
  readonly onChange?: ((tags: Array<string>) => M | undefined) | undefined
  /** Default `"Add tag..."`. */
  readonly placeholder?: string | undefined
  readonly maxTags?: number | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
  /** Other attributes for the input, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string>> | undefined
}

/**
 * ```ts
 * TagInput(h, { value: model.tags, onChange: (tags) => Message.ChangedTags({ tags }) })
 * ```
 */
const TagInput = <M>(h: Html.H<M>, options: TagInputOptions<M> = {}) =>
  TagInputState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value ?? [],
      placeholder: options.placeholder ?? "Add tag...",
      ...(options.maxTags === undefined ? {} : { maxTags: options.maxTags }),
      disabled: options.disabled === true,
      ...(options.className === undefined ? {} : { className: options.className }),
      attrs: options.attrs ?? {}
    },
    onEmit: { Changed: ({ tags }) => options.onChange?.([...tags]) }
  })

export { TagInput }
