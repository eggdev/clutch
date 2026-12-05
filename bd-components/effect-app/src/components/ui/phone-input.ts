import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChevronDown, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Phone Input: phone number input with a country code selector. `value` is
// the number: the component only reports `onChange`. The country and the open
// list are its own state.

interface Country {
  readonly code: string
  readonly dial: string
  readonly name: string
}

const COUNTRIES: ReadonlyArray<Country> = [
  { code: "US", dial: "+1", name: "United States" },
  { code: "GB", dial: "+44", name: "United Kingdom" },
  { code: "AU", dial: "+61", name: "Australia" },
  { code: "CA", dial: "+1", name: "Canada" },
  { code: "DE", dial: "+49", name: "Germany" },
  { code: "FR", dial: "+33", name: "France" },
  { code: "IN", dial: "+91", name: "India" },
  { code: "JP", dial: "+81", name: "Japan" },
  { code: "BR", dial: "+55", name: "Brazil" },
  { code: "MX", dial: "+52", name: "Mexico" }
]

const PhoneMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Selected: { code: Schema.String },
  Typed: { value: Schema.String },
  PressedOutside: {}
})

const PhoneEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String }
})

/** `document.addEventListener("mousedown", ...)`: a press outside the component closes the list. */
const OutsideMouseDown = Mount.makeStream("PhoneInputOutsideMouseDown", { args: {} }, (node: unknown) =>
  Stream.callback<typeof PhoneMessage.Type>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const handler = (event: MouseEvent) => {
          if (node instanceof Node && !(event.target instanceof Node && node.contains(event.target))) {
            Queue.offerUnsafe(queue, PhoneMessage.PressedOutside())
          }
        }
        document.addEventListener("mousedown", handler)
        return handler
      }),
      (handler) => Effect.sync(() => document.removeEventListener("mousedown", handler))
    )
  )
)

const PhoneInputState = Html.component({
  name: "PhoneInput",
  props: Schema.Struct({
    value: Schema.String,
    defaultCountry: Schema.String,
    placeholder: Schema.String,
    disabled: Schema.Boolean,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ open: Schema.Boolean, country: Schema.String }),
  message: PhoneMessage,
  events: PhoneEvents
}).make({
  init: ($) => ({
    open: false,
    country: (COUNTRIES.find((c) => c.code === $.props.defaultCountry) ?? COUNTRIES[0]!).code
  }),
  update: {
    Toggled: ($) => $.evolve({ open: !$.model.open }),
    Selected: ($, { code }) => $.evolve({ country: code, open: false }),
    Typed: ($, { value }) => $.emit(PhoneEvents.Changed({ value })),
    PressedOutside: ($) => ($.model.open ? $.evolve({ open: false }) : $.model)
  },
  view: (h, model) => {
    const { value, placeholder, disabled, className } = h.props
    const country = COUNTRIES.find((c) => c.code === model.country) ?? COUNTRIES[0]!
    return h.div
      .attr("class", cn("relative flex", className))
      .onMount(OutsideMouseDown({}))
      .children(
        // Country selector
        h.button
          .attr("type", "button")
          .attr("disabled", disabled ? "" : undefined)
          .attr(
            "class",
            cn(
              "flex h-10 items-center gap-1.5 rounded-l-[0.625rem] border border-r-0 border-border bg-secondary px-3",
              "text-sm font-medium text-foreground transition-colors hover:bg-secondary/80",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
              disabled && "cursor-not-allowed opacity-60"
            )
          )
          .on("click", PhoneMessage.Toggled())
          .children(
            h.span.children(country.dial),
            Icon(h, ChevronDown, { className: "h-3.5 w-3.5 text-muted-foreground" })
          ),
        // Phone input
        h.input
          .attr("type", "tel")
          .value(value)
          .attr("placeholder", placeholder)
          .attr("disabled", disabled ? "" : undefined)
          .attr(
            "class",
            cn(
              "h-10 flex-1 rounded-r-[0.625rem] border border-border bg-background px-3 text-sm",
              "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)] placeholder:text-muted-foreground",
              "focus-visible:border-foreground focus-visible:outline-none focus-visible:shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
              "transition-shadow duration-base",
              disabled && "cursor-not-allowed opacity-60"
            )
          )
          .on("input", ({ value: next }) => PhoneMessage.Typed({ value: next })),
        // Dropdown
        model.open
          ? h.div
            .attr(
              "class",
              "absolute left-0 top-11 z-50 w-56 rounded-[0.75rem] border border-border bg-background p-1.5 shadow-[0_0.25rem_1rem_0_oklch(0_0_0/0.08),0_0_0_0.0625rem_oklch(0_0_0/0.04)]"
            )
            .children(
              ...COUNTRIES.map((c) =>
                h.button
                  .key(c.code)
                  .attr("type", "button")
                  .attr(
                    "class",
                    cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm",
                      "transition-colors hover:bg-secondary",
                      country.code === c.code ? "text-primary font-medium" : "text-foreground"
                    )
                  )
                  .on("click", PhoneMessage.Selected({ code: c.code }))
                  .children(
                    h.span.attr("class", "w-8 font-mono text-xs text-muted-foreground").children(c.dial),
                    h.span.attr("class", "truncate").children(c.name)
                  )
              )
            )
          : null
      )
  }
})

export interface PhoneInputOptions<M> {
  /** Tells two inputs in one view apart. */
  readonly key?: string | undefined
  readonly value?: string | undefined
  readonly onChange?: ((value: string) => M | undefined) | undefined
  /** A country code from the list. Default `"US"`. */
  readonly defaultCountry?: string | undefined
  /** Default `"Phone number"`. */
  readonly placeholder?: string | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * ```ts
 * PhoneInput(h, { value: model.phone, onChange: (value) => Message.ChangedPhone({ value }) })
 * ```
 */
const PhoneInput = <M>(h: Html.H<M>, options: PhoneInputOptions<M> = {}) =>
  PhoneInputState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      value: options.value ?? "",
      defaultCountry: options.defaultCountry ?? "US",
      placeholder: options.placeholder ?? "Phone number",
      disabled: options.disabled === true,
      ...(options.className === undefined ? {} : { className: options.className })
    },
    onEmit: { Changed: ({ value }) => options.onChange?.(value) }
  })

export { PhoneInput }
