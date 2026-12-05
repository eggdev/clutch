import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  Accordion as KitAccordion,
  AccordionItem as KitAccordionItem,
  AccordionOrientation
} from "effect/ui/kit"

import { motionEl, springStateChange } from "@/lib/motion"
import { cn } from "@/lib/utils"

// -----------------------------------------------------------------------------
// Radix keyboard: Home, End and the arrows between the triggers
// -----------------------------------------------------------------------------

/**
 * Radix's accordion moves focus between the enabled triggers with the arrow
 * keys of its orientation (looping), Home and End. The kit's accordion follows
 * the ARIA pattern that dropped this, so a mount on the root adds it back:
 * triggers carry `data-radix-collection-item`, as Radix's collection does.
 */
const AccordionKeys = Mount.make(
  "AccordionKeys",
  { args: { orientation: Schema.String, rtl: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let current = args
      const onKeyDown = (event: KeyboardEvent) => {
        if (!["Home", "End", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) return
        const triggers = [...node.querySelectorAll<HTMLButtonElement>("[data-radix-collection-item]")].filter(
          (trigger) => !trigger.disabled
        )
        const at = triggers.findIndex((trigger) => trigger === event.target)
        if (at === -1) return
        event.preventDefault()
        const last = triggers.length - 1
        const next = () => (at + 1 > last ? 0 : at + 1)
        const previous = () => (at - 1 < 0 ? last : at - 1)
        const horizontal = current.orientation === "horizontal"
        let target = at
        switch (event.key) {
          case "Home":
            target = 0
            break
          case "End":
            target = last
            break
          case "ArrowRight":
            if (horizontal) target = current.rtl ? previous() : next()
            break
          case "ArrowDown":
            if (!horizontal) target = next()
            break
          case "ArrowLeft":
            if (horizontal) target = current.rtl ? next() : previous()
            break
          case "ArrowUp":
            if (!horizontal) target = previous()
            break
        }
        triggers[target % triggers.length]?.focus()
      }
      node.addEventListener("keydown", onKeyDown)
      yield* Effect.addFinalizer(() => Effect.sync(() => node.removeEventListener("keydown", onKeyDown)))
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => void (current = next)))
      return Component.noop
    }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// State: Radix's controllable `value`, `type` and `collapsible` over the kit
// -----------------------------------------------------------------------------

const StateMessage = UiSchema.TaggedEnum({
  Toggled: { value: Schema.Array(Schema.String) }
})

/** What the wrapper emits: the new value, as Radix calls `onValueChange`. */
export const AccordionEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.Array(Schema.String) }
})

/**
 * Radix's controllable value over the kit's controlled accordion: `type`
 * (`"single"` or `"multiple"`), `collapsible` (whether a single accordion lets
 * its open item close), `value` / `defaultValue` as arrays (a single accordion
 * has one at most) and the `ValueChanged` event.
 */
export const AccordionState = (Html.component as any)({
  name: "AccordionState",
  props: Schema.Struct({
    type: Schema.Literals(["single", "multiple"]),
    collapsible: Schema.optional(Schema.Boolean),
    value: Schema.optional(Schema.Array(Schema.String)),
    defaultValue: Schema.optional(Schema.Array(Schema.String)),
    disabled: Schema.optional(Schema.Boolean),
    orientation: Schema.optional(AccordionOrientation)
  }),
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: StateMessage,
  events: AccordionEvents
}).make({
  init: ($: any) => ({ value: $.props.defaultValue ?? [] }),
  update: {
    Toggled: ($: any, { value }: { value: ReadonlyArray<string> }) => {
      // A single accordion that is not `collapsible` keeps its open item open.
      if ($.props.type === "single" && $.props.collapsible !== true && value.length === 0) return $.model
      return ($.props.value === undefined ? $.evolve({ value }) : $.model).emit(AccordionEvents.ValueChanged({ value }))
    }
  },
  parts: (p: any, model: { value: ReadonlyArray<string> }) => {
    const { type, collapsible, value, defaultValue: _defaultValue, ...rest } = p.props
    return p.child(KitAccordion, {
      props: { ...rest, multiple: type === "multiple", value: value ?? model.value, keepMounted: true },
      onEmit: { Toggled: ({ value }: { value: ReadonlyArray<string> }) => StateMessage.Toggled({ value }) },
      parts: (parts: object) => ({
        ...parts,
        type,
        collapsible: type === "multiple" || collapsible === true
      })
    })
  }
}) as any

type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Button<M> = ReturnType<Html.H<M>["button"]["attr"]>
type ClassOption = { readonly className?: string | undefined }

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

const triggerClass =
  "flex flex-1 items-center justify-between py-4 font-medium transition-all hover:underline [&[data-state=open]>svg]:rotate-180"

/**
 * The original's chevron, iconoir's `nav-arrow-down`, drawn inline:
 * `<svg width="1em" height="1em" viewBox="0 0 24 24">`.
 */
const ChevronDownIcon = <M>(h: Html.H<M>, className: string) =>
  h.svg
    .attrs({
      xmlns: "http://www.w3.org/2000/svg",
      width: "1em",
      height: "1em",
      viewBox: "0 0 24 24",
      "aria-hidden": "true",
      class: className
    } as any)
    .children(
      h.path.attrs({
        fill: "none",
        stroke: "currentColor",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "stroke-width": "1.5",
        d: "m6 9l6 6l6-6"
      } as any)
    )

const state = (open: boolean) => (open ? "open" : "closed")

export interface AccordionItemParts<M> {
  readonly open: boolean
  readonly disabled: boolean
  /**
   * `<AccordionTrigger>`: the header (`h3.flex`), the trigger button and the
   * chevron. Chain the trigger's children (its label). Pass the button builder
   * to change its element.
   */
  readonly trigger: (options?: ClassOption & { readonly element?: Button<M> | undefined }) => Button<M>
  /**
   * `<AccordionContent>`: the `text-sm` panel with the height and opacity
   * motion around the content. Chain the content's children. Always present,
   * as Radix's `forceMount` content is.
   */
  readonly content: (options?: ClassOption) => Div<M>
}

export interface AccordionItemOptions<M, C> extends ClassOption {
  /** The item's value: the accordion's `value` lists it while the item is open. */
  readonly value: string
  readonly disabled?: boolean | undefined
  readonly view: (item: AccordionItemParts<M>) => C
}

export interface AccordionParts<M> {
  readonly value: ReadonlyArray<string>
  /** `<Accordion>`'s element, `h.div` when left out. Chain its class and children. */
  readonly root: (element?: Div<M>) => Div<M>
  /** `<AccordionItem>`: a `border-b` item. Put it in the root's children. */
  readonly item: <C extends View.Content<M, any>>(options: AccordionItemOptions<M, C>) => View.Content<M, any>
}

export interface AccordionOptions<M, C> {
  /** Tells two accordions in one page apart: item keys derive from it. Required in practice. */
  readonly key: string
  readonly type: "single" | "multiple"
  /** A single accordion lets its open item close. Off by default, like Radix. */
  readonly collapsible?: boolean | undefined
  readonly defaultValue?: string | ReadonlyArray<string> | undefined
  readonly value?: string | ReadonlyArray<string> | undefined
  /** Radix passes a string for a single accordion ("" when closed) and an array for a multiple one. */
  readonly onValueChange?: ((value: string | ReadonlyArray<string>) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  readonly orientation?: "vertical" | "horizontal" | undefined
  readonly dir?: "ltr" | "rtl" | undefined
  readonly view: (accordion: AccordionParts<M>) => C
}

const asArray = (value: string | ReadonlyArray<string> | undefined): ReadonlyArray<string> | undefined =>
  value === undefined ? undefined : typeof value === "string" ? (value === "" ? [] : [value]) : value

/**
 * Radix `Accordion` as the original shadcn file builds it: `border-b` items,
 * a `flex` header around the trigger, and a content panel whose height and
 * opacity follow `motion`'s `springStateChange`.
 *
 * ```ts
 * Accordion(h, {
 *   key: "faq", type: "single", collapsible: true, defaultValue: "item-1",
 *   view: (a) =>
 *     a.root().class("w-full").children(
 *       a.item({
 *         value: "item-1",
 *         view: (i) => h.div.children(i.trigger().children("Is it accessible?"), i.content().children("Yes."))
 *       })
 *     )
 * })
 * ```
 */
const Accordion = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: AccordionOptions<M, C>) => {
  const { key, type, collapsible, defaultValue, value, onValueChange, disabled, orientation, dir, view } = options
  const rtl = dir === "rtl"
  const direction = orientation ?? "vertical"
  return AccordionState(h, {
    key,
    props: {
      type,
      ...(collapsible === undefined ? {} : { collapsible }),
      ...(value === undefined ? {} : { value: asArray(value) }),
      ...(defaultValue === undefined ? {} : { defaultValue: asArray(defaultValue) }),
      ...(disabled === undefined ? {} : { disabled }),
      ...(orientation === undefined ? {} : { orientation })
    },
    onEmit: {
      ValueChanged: ({ value }: { value: ReadonlyArray<string> }) =>
        onValueChange?.(type === "multiple" ? value : (value[0] ?? ""))
    },
    view: (parts: any) =>
      view({
        value: parts.value,
        root: (element) =>
          (parts.root((element ?? h.div) as any) as any).onMount(AccordionKeys({ orientation: direction, rtl })),
        item: (item) =>
          KitAccordionItem(h, {
            key: `${key}-${item.value}`,
            props: { value: item.value, ...(item.disabled === undefined ? {} : { disabled: item.disabled }) },
            view: (kit: any) => {
              const open: boolean = kit.open
              // Radix writes its own attributes, not the kit's (`data-index`,
              // `data-open`, `data-closed`).
              const own = (builder: any) =>
                builder
                  .attrs({ "data-orientation": kit.orientation, "data-state": state(open) })
                  .attrs({ "data-index": undefined, "data-open": undefined, "data-closed": undefined })
              return own(kit.root(h.div.attr("class", cn("border-b", item.className)))).children(
                item.view({
                  open,
                  disabled: kit.disabled,
                  trigger: (triggerOptions = {}) =>
                    own(kit.trigger((triggerOptions.element ?? h.button).attr("class", cn(triggerClass, triggerOptions.className))))
                      .attrs({
                        "data-radix-collection-item": "",
                        "data-panel-open": undefined,
                        "aria-disabled": open && !parts.collapsible ? "true" : undefined
                      })
                      .forward((node: any) =>
                        own(kit.header(h.h3.attr("class", "flex"))).children(
                          node.children(
                            ChevronDownIcon(h, "h-4 w-4 shrink-0 transition-transform duration-base ease-out")
                          )
                        )
                      ),
                  content: (contentOptions = {}) => {
                    const panel = kit.panel(
                      h.div.attr("class", "text-sm").attr(
                        "style",
                        "--radix-accordion-content-height:var(--radix-collapsible-content-height);--radix-accordion-content-width:var(--radix-collapsible-content-width)"
                      )
                    )
                    return h.div
                      .attr("class", cn("pb-4 pt-0", contentOptions.className))
                      .forward((node: any) =>
                        own(panel)
                          .attrs({ hidden: undefined, inert: undefined, "data-open": undefined })
                          .children(
                            motionEl(h.div.class("overflow-hidden"), {
                              initial: false,
                              animate: open ? { height: "auto", opacity: 1 } : { height: 0, opacity: 0 },
                              transition: springStateChange
                            }).children(node)
                          )
                      ) as any
                  }
                })
              )
            }
          } as any) as any
      })
  } as any)
}

export { Accordion }
