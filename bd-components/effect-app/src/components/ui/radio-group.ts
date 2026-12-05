import { Schema } from "effect"
import { UiSchema, type View } from "effect/ui"
import { Html } from "effect/ui/html"

import { presence, springInteraction } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { BubbleInput } from "./_bubble"
import { PresenceDom } from "./_presence-dom"
import { RovingFocus } from "./_roving"

// -----------------------------------------------------------------------------
// State: Radix's RadioGroup value (controllable)
// -----------------------------------------------------------------------------

const GroupMessage = UiSchema.TaggedEnum({
  ClickedItem: { value: Schema.String }
})

const GroupEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.String }
})

const RadioGroupState = Html.component({
  name: "RadioGroup",
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    disabled: Schema.optional(Schema.Boolean)
  }),
  model: Schema.Struct({ value: Schema.NullOr(Schema.String) }),
  message: GroupMessage,
  events: GroupEvents
}).make({
  init: ($) => ({ value: $.props.defaultValue ?? null }),
  update: {
    ClickedItem: ($, { value }) => {
      const current = $.props.value ?? $.model.value
      // Radix's `Radio` checks on click only when it isn't checked yet.
      if (current === value || $.props.disabled === true) return $.model
      return $.props.value === undefined
        ? $.evolve({ value }).emit(GroupEvents.Changed({ value }))
        : $.emit(GroupEvents.Changed({ value }))
    }
  },
  parts: (p, model) => ({
    value: p.props.value ?? model.value,
    item: p.part("button", (b, value: string) => b.on("click", GroupMessage.ClickedItem({ value })))
  })
})

type KitParts = Parameters<Parameters<typeof RadioGroupState>[1]["view"]>[0]

const DOT_CLASS =
  "absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current shadow-[0_0_0_0.0625rem_color-mix(in_oklch,var(--primary)_55%,transparent),inset_0_0.0625rem_0_oklch(1_0_0/0.1)]"

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

export interface RadioGroupParts<M> {
  /** The checked value, or `null`. */
  readonly value: string | null
  /** `<RadioGroup>`: the root `<div>`. Chain the items (and their labels) as children. */
  readonly root: (options?: { readonly className?: string | undefined }) => ReturnType<Html.H<M>["div"]["attr"]>
  /** `<RadioGroupItem value>`: the radio button with its indicator dot. */
  readonly item: (
    value: string,
    options?: {
      readonly id?: string | undefined
      readonly className?: string | undefined
      readonly disabled?: boolean | undefined
      readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
    }
  ) => ReturnType<Html.H<M>["button"]["attr"]>
}

export interface RadioGroupOptions<M, C> {
  /** Tells two groups in one view apart. */
  readonly key: string
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onValueChange?: ((value: string) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  readonly required?: boolean | undefined
  readonly name?: string | undefined
  readonly className?: string | undefined
  /** Attributes for the root, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  readonly view: (group: RadioGroupParts<M>) => C
}

/**
 * Radix `RadioGroup` as the original draws it: a roving-focus
 * `role="radiogroup"` of `button[role=radio]` items whose dot springs in.
 * Arrow keys move focus and pick, Home and End move focus.
 *
 * ```ts
 * RadioGroup(h, {
 *   key: "density", defaultValue: "comfortable", attrs: { "aria-label": "Density" },
 *   view: (g) =>
 *     g.root().children(
 *       h.div.class("flex items-center gap-2").children(g.item("default", { id: "r1" }), h.label.attr("for", "r1").children("Default"))
 *     )
 * })
 * ```
 */
const RadioGroup = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: RadioGroupOptions<M, C>) =>
  RadioGroupState(h, {
    key: options.key,
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled })
    },
    onEmit: { Changed: ({ value }) => options.onValueChange?.(value) },
    view: (parts: KitParts) => options.view(styledParts(h, parts, options))
  })

const styledParts = <M, C>(h: Html.H<M>, parts: KitParts, options: RadioGroupOptions<M, C>): RadioGroupParts<M> => ({
  value: parts.value,
  root: (rootOptions = {}) =>
    h.div
      .attr("class", cn("grid gap-2", rootOptions.className ?? options.className))
      .attrs({
        role: "radiogroup",
        "aria-required": options.required === true ? "true" : "false",
        dir: "ltr",
        tabindex: "0",
        style: "outline:none",
        ...options.attrs
      })
      .onMount(RovingFocus({ selectOnArrow: true, loop: true })) as any,
  item: (value, itemOptions = {}) => {
    const checked = parts.value === value
    const disabled = options.disabled === true || itemOptions.disabled === true
    const state = checked ? "checked" : "unchecked"
    return parts
      .item(
        h.button
          .attr(
            "class",
            cn(
              "aspect-square h-4 w-4 rounded-full border border-primary text-primary ring-offset-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
              itemOptions.className
            )
          )
          .attrs({
            type: "button",
            role: "radio",
            "aria-checked": checked ? "true" : "false",
            "data-state": state,
            "data-disabled": disabled ? "" : undefined,
            "data-radix-collection-item": "",
            value,
            id: itemOptions.id,
            tabindex: "-1",
            ...itemOptions.attrs
          }),
        value
      )
      .disabled(disabled)
      .onMount(
        BubbleInput({
          type: "radio",
          checked,
          value,
          ...(options.name === undefined ? {} : { name: options.name }),
          ...(options.required === undefined ? {} : { required: options.required }),
          disabled
        })
      )
      .children(
        h.span
          .attr("class", "relative flex items-center justify-center")
          .attrs({ "data-state": state, "data-disabled": disabled ? "" : undefined })
          .onMount(
            PresenceDom({
              present: checked,
              spec: presence({
                present: checked,
                initial: { scale: 0.5, opacity: 0 },
                animate: { scale: 1, opacity: 1 },
                exit: { scale: 0.5, opacity: 0 },
                transition: springInteraction,
                initialOnMount: false
              }).spec,
              tag: "div",
              className: DOT_CLASS
            })
          )
      ) as any
  }
})

export { RadioGroup }
