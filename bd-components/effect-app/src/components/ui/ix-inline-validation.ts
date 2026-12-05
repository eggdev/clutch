import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { styleText } from "./_motion-small-b.ts"

const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const
const INSTANT = { duration: 0 } as const

const LINE = 16

export type ValidationStatus = "idle" | "pending" | "valid" | "invalid"

export type Validator = (value: string) => string | null

const Status = Schema.Literals(["idle", "pending", "valid", "invalid"])

// -----------------------------------------------------------------------------
// The checking effect: the original's `useEffect` over [value, touched, debounce]
// -----------------------------------------------------------------------------

const ValidationMessage = UiSchema.TaggedEnum({
  ChangedInput: { value: Schema.String },
  BlurredInput: {},
  /** The value changed while touched: the immediate check. */
  CheckedValue: { error: Schema.NullOr(Schema.String), filled: Schema.Boolean },
  /** The debounce ran out with the error still standing. */
  WaitedOutDebounce: { error: Schema.String }
})

export const InlineValidationEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String }
})

const ValidationEffect = Mount.makeStream(
  "InlineValidationEffect",
  { args: { spec: Schema.String } },
  (_node: unknown, args, changes) =>
    Stream.callback<typeof ValidationMessage.Type>((queue) =>
      Effect.gen(function*() {
        let handle: ReturnType<typeof setTimeout> | undefined
        const run = (spec: string) => {
          if (handle !== undefined) clearTimeout(handle)
          handle = undefined
          const { touched, filled, error, debounce } = JSON.parse(spec) as {
            touched: boolean
            filled: boolean
            error: string | null
            debounce: number
          }
          if (!touched) return
          Queue.offerUnsafe(queue, ValidationMessage.CheckedValue({ error, filled }))
          if (error !== null) {
            handle = setTimeout(() => {
              handle = undefined
              Queue.offerUnsafe(queue, ValidationMessage.WaitedOutDebounce({ error }))
            }, debounce)
          }
        }
        let last = args.spec
        run(last)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            if (handle !== undefined) clearTimeout(handle)
          })
        )
        yield* Stream.runForEach(changes, ({ spec }) =>
          Effect.sync(() => {
            if (spec === last) return
            last = spec
            run(spec)
          })
        ).pipe(Effect.forkScoped)
      })
    )
)

const InlineValidationState = Html.component({
  name: "InlineValidation",
  props: Schema.Struct({
    label: Schema.String,
    value: Schema.String,
    /** What `validate(value)` returns for the current value. */
    check: Schema.NullOr(Schema.String),
    hint: Schema.optional(Schema.String),
    id: Schema.optional(Schema.String),
    name: Schema.optional(Schema.String),
    type: Schema.optional(Schema.Literals(["text", "email", "password", "tel", "url", "search"])),
    placeholder: Schema.optional(Schema.String),
    autoComplete: Schema.optional(Schema.String),
    inputMode: Schema.optional(Schema.String),
    debounce: Schema.optional(Schema.Number),
    reserveLines: Schema.optional(Schema.Number),
    disabled: Schema.optional(Schema.Boolean),
    required: Schema.optional(Schema.Boolean),
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    touched: Schema.Boolean,
    status: Status,
    error: Schema.NullOr(Schema.String),
    message: Schema.String
  }),
  message: ValidationMessage,
  events: InlineValidationEvents
}).make({
  init: () => ({ touched: false, status: "idle" as ValidationStatus, error: null, message: "" }),
  update: {
    ChangedInput: ($, { value }) => $.emit(InlineValidationEvents.Changed({ value })),
    // `commit`: validate now.
    BlurredInput: ($) => {
      const next = $.props.check
      return $.evolve(
        next === null
          ? {
            touched: true,
            status: $.props.value.length > 0 ? ("valid" as ValidationStatus) : ("idle" as ValidationStatus),
            error: null
          }
          : { touched: true, status: "invalid" as ValidationStatus, error: next, message: next }
      )
    },
    CheckedValue: ($, { error, filled }) => {
      const resolved: ValidationStatus = filled ? "valid" : "idle"
      if (error === null) {
        return $.model.status === resolved && $.model.error === null
          ? $.model
          : $.evolve({ status: resolved, error: null })
      }
      return $.model.status === "invalid" ? $.model : $.evolve({ status: "pending" as ValidationStatus, error: null })
    },
    WaitedOutDebounce: ($, { error }) =>
      $.model.error === error ? $.model : $.evolve({ status: "invalid" as ValidationStatus, error, message: error })
  },
  view: (h, model) => {
    const props = h.props
    const reduced = reducedMotion()
    const fade = reduced ? INSTANT : CROSSFADE

    const type = props.type ?? "text"
    const debounce = props.debounce ?? 400
    const reserveLines = props.reserveLines ?? 1
    const disabled = props.disabled ?? false
    const required = props.required ?? false
    const hint = props.hint

    const fieldId = props.id ?? h.id("field")
    const hintId = h.id("hint")
    const errorId = h.id("error")

    const invalid = model.status === "invalid"
    const valid = model.status === "valid"

    const described = [hint ? hintId : null, invalid ? errorId : null].filter(Boolean).join(" ")

    const clamp = {
      display: "-webkit-box",
      "-webkit-box-orient": "vertical",
      "-webkit-line-clamp": String(reserveLines),
      overflow: "hidden"
    }

    // First paint is always the idle state; motion drives every change.
    const idleIcon = { initial: false as const, animate: { opacity: 0, scale: 0.7 } }
    const checkOptions = { initial: false as const, animate: { opacity: valid ? 1 : 0, scale: valid ? 1 : 0.7 }, transition: fade }
    const alertOptions = { initial: false as const, animate: { opacity: invalid ? 1 : 0, scale: invalid ? 1 : 0.7 }, transition: fade }
    const hintOptions = { initial: false as const, animate: { opacity: invalid ? 0 : 1, y: invalid ? 3 : 0 }, transition: fade }
    const hintIdle = { initial: false as const, animate: { opacity: 1, y: 0 } }
    const errorOptions = { initial: false as const, animate: { opacity: invalid ? 1 : 0, y: invalid ? 0 : -3 }, transition: fade }
    const errorIdle = { initial: false as const, animate: { opacity: 0, y: -3 } }

    const effect = ValidationEffect({
      spec: JSON.stringify({
        touched: model.touched,
        filled: props.value.length > 0,
        error: props.check,
        debounce,
        value: props.value
      })
    }).pipe(Mount.map((message) => message))

    return h.div
      .attr("class", cn("w-full", props.className))
      .onMount(effect)
      .children(
        h.label
          .attrs({ for: fieldId, class: "block text-[0.8125rem] font-medium text-foreground" })
          .children(props.label),
        h.div.attr("class", "relative mt-1.5").children(
          h.input
            .attrs({
              id: fieldId,
              type,
              class: `h-10 w-full rounded-lg border-2 pl-3 pr-9 text-[0.8125rem] text-foreground outline-none transition-[background-color,border-color,box-shadow] duration-fast placeholder:text-muted-foreground/70 focus-visible:outline-none disabled:opacity-50 ${
                invalid ? "border-destructive bg-card" : "border-border bg-input focus:border-ring focus:bg-card"
              }`
            })
            .attr("name", props.name)
            .attr("placeholder", props.placeholder)
            .attr("autocomplete", props.autoComplete)
            .attr("inputmode", props.inputMode)
            .attr("disabled", disabled ? "" : undefined)
            .attr("required", required ? "" : undefined)
            .attr("aria-required", required ? "true" : undefined)
            .attr("aria-describedby", described || undefined)
            .attr("aria-invalid", String(invalid) as "true" | "false")
            .value(props.value)
            .on("input", ({ value }) => ValidationMessage.ChangedInput({ value }))
            .on("blur", ValidationMessage.BlurredInput()),
          h.span
            .attrs({
              class: "pointer-events-none absolute right-3 top-1/2 grid size-3.5 -translate-y-1/2 place-items-center",
              "aria-hidden": "true"
            })
            .children(
              h.svg
                .attrs({
                  viewBox: "0 0 12 12",
                  width: "14",
                  height: "14",
                  fill: "none",
                  class: "col-start-1 row-start-1 text-muted-foreground"
                })
                .key("valid")
                .style(firstStyle(idleIcon))
                .onMount(motion(checkOptions))
                .children(
                  h.path.attrs({
                    d: "M2 6.3 4.7 9 10 3.2",
                    stroke: "currentColor",
                    "stroke-width": "1.6",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round"
                  })
                ),
              h.svg
                .attrs({
                  viewBox: "0 0 12 12",
                  width: "14",
                  height: "14",
                  fill: "none",
                  class: "col-start-1 row-start-1 text-destructive"
                })
                .key("invalid")
                .style(firstStyle(idleIcon))
                .onMount(motion(alertOptions))
                .children(
                  h.path.attrs({ d: "M6 2v4.4", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round" }),
                  h.rect.attrs({ x: "5.15", y: "8.4", width: "1.7", height: "1.7", rx: "0.5", fill: "currentColor" })
                )
            )
        ),
        h.div
          .attrs({ class: "relative mt-1.5 grid" })
          .style({ height: `${reserveLines * LINE}px` })
          .children(
            hint
              ? h.p
                .key("hint")
                .attrs({
                  "aria-hidden": "true",
                  class: "col-start-1 row-start-1 text-[0.7188rem] leading-[1rem] text-muted-foreground"
                })
                .attr("style", styleText(clamp, firstStyle(hintIdle)))
                .onMount(motion(hintOptions))
                .children(hint)
              : null,
            h.p
              .key("error")
              .attrs({
                "aria-hidden": "true",
                class: "col-start-1 row-start-1 text-[0.7188rem] leading-[1rem] text-destructive"
              })
              .attr("style", styleText(clamp, firstStyle(errorIdle)))
              .onMount(motion(errorOptions))
              .children(model.error ?? model.message),
            hint ? h.span.attrs({ id: hintId, class: "sr-only" }).children(hint) : null,
            h.span
              .attrs({
                id: errorId,
                role: "status",
                "aria-live": "polite",
                "aria-atomic": "true",
                class: "sr-only"
              })
              .children(model.error ?? "")
          )
      )
  }
})

export interface InlineValidationOptions<M> {
  /** Tells two fields in one view apart. */
  readonly key: string
  readonly label: string
  readonly value: string
  readonly onChange: (value: string) => M | undefined
  readonly validate: Validator
  readonly hint?: string | undefined
  readonly id?: string | undefined
  readonly name?: string | undefined
  readonly type?: "text" | "email" | "password" | "tel" | "url" | "search" | undefined
  readonly placeholder?: string | undefined
  readonly autoComplete?: string | undefined
  readonly inputMode?: string | undefined
  readonly debounce?: number | undefined
  readonly reserveLines?: number | undefined
  readonly disabled?: boolean | undefined
  readonly required?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * A labelled text field that validates once it has been left, then as you
 * type (debounced), with a status icon and a reserved message line so the
 * layout never shifts. The value is controlled: keep it in your Model and
 * update it in `onChange`.
 */
export const InlineValidation = <M>(h: Html.H<M>, options: InlineValidationOptions<M>) => {
  const { key, onChange, validate, ...rest } = options
  const props: Record<string, unknown> = { check: validate(rest.value) }
  for (const [name, value] of Object.entries(rest)) if (value !== undefined) props[name] = value
  return InlineValidationState(h, {
    key,
    props: props as any,
    onEmit: { Changed: ({ value }) => onChange(value) }
  })
}
