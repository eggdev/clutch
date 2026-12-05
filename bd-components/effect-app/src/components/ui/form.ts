import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

// Form: shadcn's react-hook-form wrapper. `Form` owns the values and errors
// (react-hook-form's `useForm`), `form.field(name)` is `FormField` +
// `FormItem`'s ids, and its `item`, `label`, `control`, `description` and
// `message` are `FormItem`, `FormLabel`, `FormControl`, `FormDescription` and
// `FormMessage`.
//
// Validation timing is react-hook-form's default: `mode: "onSubmit"` (nothing
// is checked until the form is submitted) and `reValidateMode: "onChange"`
// (after the first submit a field is checked again as it changes). A failed
// submit focuses the first invalid control (`shouldFocusError`).

const FormMsg = UiSchema.TaggedEnum({
  Changed: { name: Schema.String, value: Schema.Any },
  Submitted: {},
  Reset: {}
})

const FormEvents = UiSchema.TaggedEnum({
  /** `handleSubmit`'s valid callback. */
  Submitted: { values: Schema.Any },
  /** `handleSubmit`'s invalid callback. */
  Invalid: { errors: Schema.Any }
})

type Values = Record<string, unknown>
type Errors = Record<string, string>

/** Focuses the first `aria-invalid` control once a submit has failed. */
const FocusFirstInvalid = Mount.make("FormFocusFirstInvalid", { args: { tick: Schema.Number } }, (node: unknown, args, changes) =>
  Effect.gen(function*() {
    if (!(node instanceof HTMLElement)) return Component.noop
    let last = args.tick
    yield* Stream.runForEach(changes, (next) =>
      Effect.gen(function*() {
        if (next.tick === last) return
        last = next.tick
        // The change is delivered with the render that set `aria-invalid`.
        yield* Effect.yieldNow
        const target = node.querySelector<HTMLElement>('[aria-invalid="true"]')
        target?.focus()
      }))
    return Component.noop
  }).pipe(Effect.scoped)
)

const errorsFor = (resolver: ((values: Values) => Errors) | undefined, values: Values): Errors => {
  const found = resolver?.(values) ?? {}
  const errors: Errors = {}
  for (const [name, message] of Object.entries(found)) {
    if (message !== undefined && message !== "") errors[name] = message
  }
  return errors
}

export const FormState = Html.component({
  name: "Form",
  props: Schema.Struct({
    id: Schema.String,
    defaultValues: Schema.Any,
    resolver: Schema.optional(Schema.Any)
  }),
  model: Schema.Struct({
    values: Schema.Record(Schema.String, Schema.Any),
    errors: Schema.Record(Schema.String, Schema.String),
    isSubmitted: Schema.Boolean,
    isSubmitSuccessful: Schema.Boolean,
    focusTick: Schema.Number
  }),
  message: FormMsg,
  events: FormEvents
}).make({
  init: ($) => ({
    values: { ...($.props.defaultValues as Values) },
    errors: {},
    isSubmitted: false,
    isSubmitSuccessful: false,
    focusTick: 0
  }),
  update: {
    Changed: ($, { name, value }) => {
      const values = { ...$.model.values, [name]: value }
      if (!$.model.isSubmitted) return $.evolve({ values })
      // `reValidateMode: "onChange"`: the resolver runs for the field that changed.
      const found = errorsFor($.props.resolver as any, values)
      const errors = { ...$.model.errors }
      if (found[name] === undefined) delete errors[name]
      else errors[name] = found[name]!
      return $.evolve({ values, errors })
    },
    Submitted: ($) => {
      const errors = errorsFor($.props.resolver as any, $.model.values)
      if (Object.keys(errors).length === 0) {
        return $.evolve({ errors, isSubmitted: true, isSubmitSuccessful: true })
          .emit(FormEvents.Submitted({ values: $.model.values }))
      }
      return $.evolve({ errors, isSubmitted: true, isSubmitSuccessful: false, focusTick: $.model.focusTick + 1 })
        .emit(FormEvents.Invalid({ errors }))
    },
    Reset: ($) =>
      $.evolve({
        values: { ...($.props.defaultValues as Values) },
        errors: {},
        isSubmitted: false,
        isSubmitSuccessful: false
      })
  },
  parts: (p, model) => ({
    values: model.values as Values,
    errors: model.errors as Errors,
    isSubmitted: model.isSubmitted,
    isSubmitSuccessful: model.isSubmitSuccessful,
    id: p.props.id,
    form: p.part("form", (b) =>
      b.on("submit", FormMsg.Submitted(), { preventDefault: true }).onMount(FocusFirstInvalid({ tick: model.focusTick }))),
    input: p.part("input", (b, spec: { name: string }) =>
      b.on("input", ({ value }) => FormMsg.Changed({ name: spec.name, value }))),
    textarea: p.part("textarea", (b, spec: { name: string }) =>
      b.on("input", ({ value }) => FormMsg.Changed({ name: spec.name, value }))),
    resetButton: p.part("button", (b) => b.on("click", FormMsg.Reset()))
  })
})

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

type KitParts = Parameters<Parameters<typeof FormState>[1]["view"]>[0]
type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type P<M> = ReturnType<Html.H<M>["p"]["attr"]>

export interface FormFieldParts<M> {
  readonly name: string
  readonly value: unknown
  /** `fieldState.error?.message`. */
  readonly error: string | undefined
  readonly formItemId: string
  readonly formDescriptionId: string
  readonly formMessageId: string
  /** `<FormItem>`: the wrapper. Chain the label, control, description and message. */
  readonly item: (options?: ClassOption) => Div<M>
  /** `<FormLabel>`. Chain its text. */
  readonly label: (options?: ClassOption) => ReturnType<typeof Label<M>>
  /**
   * `<FormControl>`: the control's `id`, `aria-describedby` and `aria-invalid`
   * only, for a control that keeps its own value (a checkbox, a switch).
   */
  readonly slot: <B>(element: B) => B
  /**
   * `<FormControl><Input {...field} /></FormControl>`: `slot`, plus the field's
   * `name`, `value` and `input` handler. Pass the `<input>`; `as: "textarea"`
   * for a `<textarea>`.
   */
  readonly control: <B>(element: B, options?: { readonly as?: "input" | "textarea" }) => B
  /** `<FormDescription>`. Chain its text. */
  readonly description: (options?: ClassOption) => P<M>
  /**
   * `<FormMessage>`: the error, or the children given here. `undefined` when
   * there is neither (it renders nothing), so it can sit in a children list.
   */
  readonly message: (options?: ClassOption & { readonly children?: string | undefined }) => P<M> | undefined
}

export interface FormContext<M> {
  readonly values: Values
  readonly errors: Errors
  readonly isSubmitted: boolean
  readonly isSubmitSuccessful: boolean
  /** The `<form>`: `onSubmit={form.handleSubmit(...)}`. Chain `class` and the children. */
  readonly root: (element?: ReturnType<Html.H<M>["form"]["attr"]>) => ReturnType<Html.H<M>["form"]["attr"]>
  /** `<FormField name>`. */
  readonly field: (name: string) => FormFieldParts<M>
  /** `form.reset()` on press: pass the `<button>`. */
  readonly resetButton: <B>(element: B) => B
}

export interface FormOptions<M, V extends Values, C> {
  /** Tells two forms in one view apart. */
  readonly key?: string | undefined
  readonly defaultValues: V
  /**
   * `resolver`: error messages by field name for the values, none when valid.
   */
  readonly resolver?: ((values: V) => Record<string, string | undefined>) | undefined
  /** `handleSubmit`'s valid callback. */
  readonly onSubmit?: ((values: V) => M | undefined) | undefined
  /** `handleSubmit`'s invalid callback. */
  readonly onInvalid?: ((errors: Errors) => M | undefined) | undefined
  readonly view: (form: FormContext<M>) => C
}

const Form = <M, V extends Values, C extends View.Content<M, any>>(h: Html.H<M>, options: FormOptions<M, V, C>) => {
  const id = h.id("form", options.key)
  return FormState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      id,
      defaultValues: options.defaultValues,
      ...(options.resolver === undefined ? {} : { resolver: options.resolver })
    },
    onEmit: {
      Submitted: ({ values }: { values: unknown }) => options.onSubmit?.(values as V),
      Invalid: ({ errors }: { errors: unknown }) => options.onInvalid?.(errors as Errors)
    },
    view: (parts: KitParts) => options.view(styled(h, parts))
  } as any)
}

const styled = <M>(h: Html.H<M>, parts: KitParts): FormContext<M> => ({
  values: parts.values,
  errors: parts.errors,
  isSubmitted: parts.isSubmitted,
  isSubmitSuccessful: parts.isSubmitSuccessful,
  root: (element) => parts.form((element ?? h.form) as any) as any,
  field: (name) => fieldParts(h, parts, name),
  resetButton: (element) => parts.resetButton(element as any) as any
})

const fieldParts = <M>(h: Html.H<M>, parts: KitParts, name: string): FormFieldParts<M> => {
  const itemId = `${parts.id}-${name}`
  const formItemId = `${itemId}-form-item`
  const formDescriptionId = `${itemId}-form-item-description`
  const formMessageId = `${itemId}-form-item-message`
  const error = parts.errors[name]
  const slot = <B>(element: B): B =>
    (element as any)
      .attr("id", formItemId)
      .attr("aria-describedby", error === undefined ? formDescriptionId : `${formDescriptionId} ${formMessageId}`)
      .attr("aria-invalid", error === undefined ? "false" : "true")
  return {
    name,
    value: parts.values[name],
    error,
    formItemId,
    formDescriptionId,
    formMessageId,
    item: (options = {}) => h.div.attr("class", cn("flex flex-col gap-1.5", options.className)),
    label: (options = {}) => Label(h, { htmlFor: formItemId, className: cn(error !== undefined && "text-destructive", options.className) }),
    slot,
    control: (element, options = {}) => {
      const as = options.as ?? "input"
      const value = parts.values[name]
      const bound = slot(element) as any
      return (as === "textarea" ? parts.textarea(bound.attr("name", name).value(String(value ?? "")), { name }) : parts.input(bound.attr("name", name).value(String(value ?? "")), { name })) as any
    },
    description: (options = {}) =>
      h.p.attr("id", formDescriptionId).attr("class", cn("text-xs text-muted-foreground", options.className)),
    message: (options = {}) => {
      const body = error ?? options.children
      if (body === undefined || body === "") return undefined
      return h.p
        .attr("id", formMessageId)
        .attr("class", cn("text-xs font-medium text-destructive", options.className))
        .children(body) as any
    },
  }
}

export { Form }
