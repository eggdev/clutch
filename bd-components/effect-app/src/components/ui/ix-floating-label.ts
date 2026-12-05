import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior, freeze } from "./_motion-small.ts"
import { motion, reducedMotion } from "@/lib/motion"

const INSTANT = { duration: 0 } as const

const LIFT = { type: "spring", stiffness: 760, damping: 46, mass: 0.5 } as const

const RAISE = -32
const SLIDE = -12
const SHRINK = 0.92

const FloatingMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Focused: {},
  Blurred: {},
  Mounted: {}
})

export const FloatingLabelEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String },
  Focused: {},
  Blurred: {}
})

/** `useFloatingLabel`'s effect: the first fill is instant until the field has mounted. */
const Ready = behavior("FloatingLabelReady", {}, ({ send }) => {
  send(FloatingMessage.Mounted() as never)
})

const FloatingState = Html.component({
  name: "FloatingLabelInput",
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    disabled: Schema.Boolean
  }),
  model: Schema.Struct({
    text: Schema.String,
    focused: Schema.Boolean,
    instant: Schema.Boolean
  }),
  message: FloatingMessage,
  events: FloatingLabelEvents
}).make({
  init: ($) => ({ text: $.props.defaultValue ?? "", focused: false, instant: true }),
  update: {
    Typed: ($, { value }) => {
      const step = $.props.value === undefined ? $.evolve({ text: value, instant: false }) : $.evolve({ instant: false })
      return step.emit(FloatingLabelEvents.Changed({ value }))
    },
    Focused: ($) => $.evolve({ focused: true }).emit(FloatingLabelEvents.Focused()),
    Blurred: ($) => $.evolve({ focused: false }).emit(FloatingLabelEvents.Blurred()),
    Mounted: ($) => ($.model.instant ? $.evolve({ instant: false }) : $.model)
  },
  parts: (p, model) => {
    const text = p.props.value ?? model.text
    const focused = model.focused && !p.props.disabled
    return {
      text,
      length: text.length,
      focused,
      raised: focused || text.length > 0,
      instant: model.instant && !focused,
      root: p.part((b: any) => b.onMount(Ready({}))),
      input: p.part((b: any) =>
        b
          .on("input", ({ value }: { readonly value: string }) => FloatingMessage.Typed({ value }))
          .on("focus", () => FloatingMessage.Focused())
          .on("blur", () => FloatingMessage.Blurred())
      )
    }
  }
})

export interface FloatingLabelInputOptions<M> {
  readonly key?: string | undefined
  readonly label: string
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onChange?: ((value: string) => M | undefined) | undefined
  readonly onFocus?: (() => M | undefined) | undefined
  readonly onBlur?: (() => M | undefined) | undefined
  readonly hint?: string | undefined
  readonly invalid?: boolean | undefined
  readonly id?: string | undefined
  readonly name?: string | undefined
  readonly type?: "text" | "email" | "password" | "search" | "tel" | "url" | undefined
  readonly autoComplete?: string | undefined
  readonly inputMode?: string | undefined
  readonly maxLength?: number | undefined
  readonly required?: boolean | undefined
  readonly disabled?: boolean | undefined
  readonly readOnly?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * A text field whose label sits in the field and lifts above it on focus or
 * when it has text. Returns the root element.
 */
export const FloatingLabelInput = <M>(h: Html.H<M>, options: FloatingLabelInputOptions<M>) => {
  const uid = h.id("floating-label", options.key)
  const fieldId = options.id ?? `${uid}-field`
  const hintId = `${uid}-hint`
  const reduced = reducedMotion()
  const {
    label,
    hint,
    invalid = false,
    name,
    type = "text",
    autoComplete,
    inputMode,
    maxLength,
    required = false,
    disabled = false,
    readOnly = false,
    className = ""
  } = options

  return FloatingState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      disabled
    },
    onEmit: {
      Changed: ({ value }) => options.onChange?.(value),
      Focused: () => options.onFocus?.(),
      Blurred: () => options.onBlur?.()
    },
    view: (field: any) => {
      const { text, length, focused, raised, instant } = field
      const move = reduced || instant ? INSTANT : LIFT
      const lift = {
        initial: false as const,
        animate: { y: raised ? RAISE : 0, x: raised ? SLIDE : 0, scale: raised ? SHRINK : 1 },
        transition: move
      }
      const first = freeze(uid, "label", () => ({
        transform: raised
          ? `translateX(${SLIDE}px) translateY(${RAISE}px) scale(${SHRINK})`
          : "translateX(0px) translateY(0px) scale(1)"
      }))
      return field.root(h.div.attr("class", `w-full ${className}`)).children(
        h.div.attr("class", "relative pt-[1.25rem]").children(
          h.div
            .attr(
              "class",
              `relative h-10 rounded-lg border-2 transition-[background-color,border-color,box-shadow] duration-fast ${
                invalid ? "border-destructive bg-card" : focused ? "border-ring bg-card" : "border-border bg-input"
              } ${disabled ? "opacity-55" : ""}`
            )
            .children(
              field.input(
                h.input
                  .attr("id", fieldId)
                  .attr("name", name)
                  .attr("type", type)
                  .value(text)
                  .attr("autocomplete", autoComplete)
                  .attr("inputmode", inputMode)
                  .attr("maxlength", maxLength === undefined ? undefined : String(maxLength))
                  .attr("required", required ? "" : undefined)
                  .attr("disabled", disabled ? "" : undefined)
                  .attr("readonly", readOnly ? "" : undefined)
                  .attr("aria-required", required ? "true" : undefined)
                  .attr("aria-invalid", invalid ? "true" : undefined)
                  .attr("aria-describedby", hint ? hintId : undefined)
                  .attr(
                    "class",
                    "absolute inset-0 h-full w-full rounded-md bg-transparent px-3 py-0 text-[0.8125rem] leading-[1.25rem] text-foreground outline-none focus-visible:outline-none disabled:cursor-not-allowed"
                  )
              )
            ),
          h.label
            .attr("for", fieldId)
            .style({ ...first, transformOrigin: "0px 0px", willChange: "transform" })
            .attr(
              "class",
              `absolute left-3 top-[2rem] block cursor-text select-none text-[0.8125rem] leading-[1rem] ${
                invalid ? "text-destructive" : raised ? "text-muted-foreground" : "text-muted-foreground/70"
              }`
            )
            .onMount(motion(lift))
            .children(
              label,
              required
                ? h.span.attr("aria-hidden", "true").attr("class", "ml-0.5 text-muted-foreground/70").children("*")
                : null
            )
        ),
        h.div.attr("class", "mt-1.5 flex h-[1rem] items-start gap-3").children(
          h.p
            .attr("aria-hidden", "true")
            .attr(
              "class",
              `min-w-0 flex-1 truncate text-[0.7188rem] leading-[1rem] ${
                invalid ? "text-destructive" : "text-muted-foreground"
              }`
            )
            .children(hint ?? ""),
          maxLength !== undefined
            ? h.span
              .attr("aria-hidden", "true")
              .attr(
                "class",
                "grid shrink-0 justify-items-end font-mono text-[0.6563rem] leading-[1rem] tabular-nums text-muted-foreground/70"
              )
              .children(
                h.span.attr("class", "invisible col-start-1 row-start-1").children(`${maxLength} / ${maxLength}`),
                h.span.attr("class", "col-start-1 row-start-1").children(`${length} / ${maxLength}`)
              )
            : null,
          hint ? h.span.attr("id", hintId).attr("class", "sr-only").children(hint) : null
        )
      )
    }
  })
}
