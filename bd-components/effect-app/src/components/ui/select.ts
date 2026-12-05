import { Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"
import { Positioning, Select as KitSelect, SelectItem as KitSelectItem } from "effect/ui/kit"

import { firstStyle, motion, springInteraction } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, cssText } from "./_menu-behavior"
import { popperDefaults, positionerBox, radixVars, stateAttrs } from "./_overlay"

// Radix `Select` as shadcn styles it (`position="popper"`), over the kit's
// `Select`: the controllable `value` and `open` state of Radix, its popper
// defaults (below the trigger, start-aligned, 10px collision padding), the
// `data-state` / `data-placeholder` / `data-highlighted` attributes, and the
// content that grows in with a spring.
//
// The kit needs every option up front (`items`, with a label for typeahead
// and for the trigger's text), so the options go in `items` and the view
// draws them with `item({ value })`, as the JSX does with `<SelectItem>`.

// -----------------------------------------------------------------------------
// State
// -----------------------------------------------------------------------------

const SelectMessage = UiSchema.TaggedEnum({
  RequestedOpen: { reason: Schema.String },
  RequestedClose: { reason: Schema.String },
  Picked: { value: Schema.String }
})

export const SelectEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String },
  OpenChanged: { open: Schema.Boolean }
})

/**
 * Radix's controllable select state over the kit's controlled `Select`:
 * `value` / `defaultValue` and `open` / `defaultOpen`, with `ValueChanged`
 * and `OpenChanged` as `onValueChange` and `onOpenChange`.
 */
export const SelectState = Html.component({
  name: "SelectState",
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    items: Schema.Array(KitSelectItem),
    placeholder: Schema.optional(Schema.String),
    disabled: Schema.optional(Schema.Boolean),
    modal: Schema.optional(Schema.Boolean),
    alignItemWithTrigger: Schema.optional(Schema.Boolean),
    ...Positioning.PositionerFields
  }),
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.NullOr(Schema.String) }),
  message: SelectMessage,
  events: SelectEvents
} as any).make({
  init: ($: any) => ({ open: $.props.defaultOpen ?? false, value: $.props.defaultValue ?? null }),
  update: {
    RequestedOpen: ($: any) =>
      $.props.open === undefined
        ? $.evolve({ open: true }).emit(SelectEvents.OpenChanged({ open: true }))
        : $.emit(SelectEvents.OpenChanged({ open: true })),
    RequestedClose: ($: any) =>
      $.props.open === undefined
        ? $.evolve({ open: false }).emit(SelectEvents.OpenChanged({ open: false }))
        : $.emit(SelectEvents.OpenChanged({ open: false })),
    Picked: ($: any, { value }: { value: string }) =>
      $.props.value === undefined
        ? $.evolve({ value }).emit(SelectEvents.ValueChanged({ value }))
        : $.emit(SelectEvents.ValueChanged({ value }))
  },
  parts: (p: any, model: { open: boolean; value: string | null }) => {
    const { defaultValue: _defaultValue, defaultOpen: _defaultOpen, value: controlled, open: controlledOpen, ...rest } = p.props
    return p.child(KitSelect, {
      props: { ...rest, open: controlledOpen ?? model.open, value: controlled ?? model.value },
      onEmit: (event: any) =>
        event._tag === "RequestedOpen"
          ? SelectMessage.RequestedOpen({ reason: event.reason ?? "trigger-press" })
          : event._tag === "RequestedClose"
          ? SelectMessage.RequestedClose({ reason: event.reason ?? "none" })
          : event._tag === "Picked"
          ? typeof event.value === "string"
            ? SelectMessage.Picked({ value: event.value })
            : undefined
          : undefined,
      parts: (parts: object) => parts
    })
  }
} as any) as any

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

// The browser gives a manual popover a border, padding, a background and
// `overflow: auto`: reset them, the popup carries the look.
const reset = "margin:0;padding:0;border:0;background:transparent;overflow:visible;color:inherit"

const check = <M>(h: Html.H<M>, d: string, className: string) =>
  (h.svg as any)
    .attrs({ xmlns: "http://www.w3.org/2000/svg", width: "1em", height: "1em", viewBox: "0 0 24 24", "aria-hidden": "true", class: className })
    .children(
      h.path.attrs({
        fill: "none",
        stroke: "currentColor",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "stroke-width": "1.5",
        d
      })
    )

type KitParts = any
type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Span<M> = ReturnType<Html.H<M>["span"]["attr"]>
type Button<M> = ReturnType<Html.H<M>["button"]["attr"]>

export interface SelectItemSpec {
  readonly value: string
  /** The text of the option: the trigger shows it and typeahead matches it. */
  readonly label: string
  readonly disabled?: boolean | undefined
}

export interface SelectParts<M> {
  readonly open: boolean
  /** The selected value, `null` while nothing is selected. */
  readonly selected: string | null
  /**
   * `<SelectTrigger size className>`: the button, with the chevron after the
   * children given here.
   */
  readonly trigger: (
    options?: ClassOption & { readonly size?: "default" | "sm" | undefined; readonly attrs?: Readonly<Record<string, string>> | undefined },
    ...children: ReadonlyArray<unknown>
  ) => Button<M>
  /** `<SelectValue>`: the selected option's text, or the placeholder. */
  readonly value: () => Span<M>
  /**
   * `<SelectContent className>`: the portal, the positioner and the popup,
   * with the viewport around the children. `undefined` while closed.
   */
  readonly content: (options?: ClassOption, ...children: ReadonlyArray<unknown>) => Div<M> | undefined
  /** `<SelectGroup>`: `id` ties its `label` to it. */
  readonly group: (id: string, ...children: ReadonlyArray<unknown>) => Div<M>
  /** `<SelectLabel>` of the group `group`. */
  readonly label: (group: string, options?: ClassOption, ...children: ReadonlyArray<unknown>) => Div<M>
  /**
   * `<SelectItem value className>`: the label (from `items`) is its text, or
   * the children given here.
   */
  readonly item: (options: ClassOption & { readonly value: string }, ...children: ReadonlyArray<unknown>) => Div<M>
  /** `<SelectSeparator>`. */
  readonly separator: (options?: ClassOption) => Div<M>
}

export interface SelectOptions<M, C> extends Positioning.PositionerOptions {
  /** Tells two selects in one view apart. */
  readonly key?: string | undefined
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onValueChange?: ((value: string) => M | undefined) | undefined
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  /**
   * The `id` of the trigger button, so a `<label for>` reaches it. In React
   * it is `<SelectTrigger id>`; the kit owns the trigger's id (the popup is
   * anchored to it), so it is set here and an `id` in `trigger({ attrs })`
   * has no effect.
   */
  readonly id?: string | undefined
  /** Every option, in the order they are drawn. */
  readonly items: ReadonlyArray<SelectItemSpec>
  /** What `<SelectValue placeholder>` shows while nothing is selected. */
  readonly placeholder?: string | undefined
  readonly view: (select: SelectParts<M>) => C | ReadonlyArray<C>
}

/**
 * Radix `Select` with the shadcn styling and `position="popper"`. The root
 * draws no element in Radix; here a `display: contents` box holds the trigger
 * and the content, which the kit shows in the top layer.
 *
 * ```ts
 * Select(h, {
 *   items: [{ value: "apple", label: "Apple" }],
 *   placeholder: "Select a fruit",
 *   view: (s) => [
 *     s.trigger({ className: "w-[180px]" }, s.value()),
 *     s.content({}, s.item({ value: "apple" }))
 *   ]
 * })
 * ```
 */
const Select = <M, C extends View.Content<M, any> | undefined>(h: Html.H<M>, options: SelectOptions<M, C>) => {
  const { key, value, defaultValue, onValueChange, open, defaultOpen, onOpenChange, disabled, id, items, placeholder, view, ...position } = options
  return (SelectState as any)(h, {
    ...(key === undefined ? {} : { key }),
    props: {
      ...popperDefaults,
      // Radix Select's popper defaults: below, start-aligned, 10px collision padding.
      side: "bottom",
      align: "start",
      sideOffset: 0,
      collisionPadding: 10,
      alignItemWithTrigger: false,
      items: items.map((item) => ({
        value: item.value,
        label: item.label,
        ...(item.disabled === undefined ? {} : { disabled: item.disabled })
      })),
      ...(placeholder === undefined ? {} : { placeholder }),
      ...(value === undefined ? {} : { value }),
      ...(defaultValue === undefined ? {} : { defaultValue }),
      ...(open === undefined ? {} : { open }),
      ...(defaultOpen === undefined ? {} : { defaultOpen }),
      ...(disabled === undefined ? {} : { disabled }),
      ...(id === undefined ? {} : { id }),
      ...position
    },
    onEmit: {
      ValueChanged: ({ value }: { value: string }) => onValueChange?.(value),
      OpenChanged: ({ open }: { open: boolean }) => onOpenChange?.(open)
    },
    view: (parts: KitParts) =>
      h.div.attr("class", "contents").children(...(([view(styledParts(h, parts, items))].flat() as ReadonlyArray<unknown>).filter((c) => c !== undefined) as any))
  })
}

/** Milliseconds after the content mounts before an outside press counts (Radix arms late). */
const radixArmDelay = 16

/** The content box itself; `popupOf` is its positioner, whose blocker covers the page. */
const contentOf = (node: HTMLElement) =>
  node.querySelector<HTMLElement>("[data-radix-select-viewport]")?.parentElement?.parentElement

const popupOf = (node: HTMLElement) =>
  node.querySelector<HTMLElement>("[data-radix-select-viewport]")?.parentElement?.parentElement?.parentElement

/**
 * Radix focuses the selected item, or else the first, when the content opens;
 * the kit does that for a keyboard open only. A pointer open lands with nothing
 * highlighted, so the first ArrowDown the kit would see is sent for it.
 */
const HighlightFirst = behavior("SelectHighlightFirst", {}, ({ node }) => {
  // Radix arms its outside-press listener in a passive effect plus
  // `setTimeout(0)`, so a press in the first moments after the content mounts
  // is not an outside press. A production build measures that at 4 to 12 ms
  // after the mount (about 15 ms after the opening pointerdown); the kit arms
  // at once. One frame, from the mount, covers it: nobody presses that fast,
  // but a scripted press right after the opening click does.
  // The behavior outlives a close; each time the viewport appears is an open.
  let armedAt = performance.now() + radixArmDelay
  let open = popupOf(node) !== null
  const watch = new MutationObserver(() => {
    const now = popupOf(node) !== null
    if (now && !open) armedAt = performance.now() + radixArmDelay
    open = now
  })
  watch.observe(node, { childList: true, subtree: true })
  // A press that Radix does not see as outside is not seen by the kit either,
  // from its pointerdown to its click.
  let ignoring = false
  const swallow = (event: Event) => {
    if (event.type === "pointerdown") {
      ignoring = false
      if (performance.now() >= armedAt) return
      if (event.target instanceof Node && contentOf(node)?.contains(event.target)) return
      ignoring = true
    }
    if (!ignoring) return
    if (event.type === "click") ignoring = false
    // Radix traps focus in the content, so the press does not take it away.
    if (event.type === "mousedown") event.preventDefault()
    event.stopImmediatePropagation()
  }
  const types = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]
  for (const type of types) window.addEventListener(type, swallow, true)
  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      const popup = popupOf(node)
      if (!popup || popup.querySelector("[data-highlighted]")) return
      const target = (document.activeElement && popup.contains(document.activeElement) ? document.activeElement : popup) as HTMLElement
      target.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }))
    })
  })
  return () => {
    watch.disconnect()
    for (const type of types) window.removeEventListener(type, swallow, true)
    cancelAnimationFrame(frame)
  }
})

const triggerBase =
  "flex w-full items-center justify-between rounded-md border border-border bg-secondary px-3 py-2 text-sm"

const styledParts = <M>(h: Html.H<M>, parts: KitParts, items: ReadonlyArray<SelectItemSpec>): SelectParts<M> => {
  const labels = new Map(items.map((item) => [item.value, item.label]))
  return {
    open: parts.open,
    selected: parts.selected,
    trigger: (options = {}, ...children) =>
      stateAttrs(
        parts.trigger(
          h.button
            .attr(
              "class",
              cn(
                triggerBase,
                options.size === "sm" ? "h-8" : "h-9",
                "shadow-[inset_0_0.0625rem_0.125rem_oklch(0_0_0/0.2)]",
                "placeholder:text-muted-foreground",
                "transition-[border-color,box-shadow] duration-fast",
                "hover:border-border/80",
                "focus:outline-none focus:border-primary/60 focus:shadow-[inset_0_0.0625rem_0.125rem_oklch(0_0_0/0.1),0_0_0_0.1875rem_color-mix(in_oklch,var(--primary)_30%,transparent)]",
                "disabled:cursor-not-allowed disabled:opacity-50",
                options.className
              )
            )
            .attrs(options.attrs ?? {})
        ),
        parts.open
      ).children(
        ...(children as any),
        parts.icon(h.span.attr("class", "contents")).children(check(h, "m6 9l6 6l6-6", "h-4 w-4 opacity-50")) as any
      ) as any,
    value: () => parts.value(h.span.attr("style", "pointer-events: none")) as any,
    content: (options = {}, ...children) => {
      if (!parts.mounted) return undefined as any
      const open: boolean = parts.open
      const spring = {
        initial: { opacity: 0, scale: 0.95 },
        animate: { opacity: 1, scale: 1 },
        transition: springInteraction
      }
      const popup = stateAttrs(
        parts.popup(
          h.div.attr(
            "class",
            cn(
              "relative z-50 min-w-[8rem] overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground",
              "shadow-[0_0.25rem_0.375rem_-0.0625rem_oklch(0_0_0/0.4),0_0.5rem_1.5rem_-0.25rem_oklch(0_0_0/0.5),0_0_0_0.0625rem_oklch(1_0_0/0.04)]",
              "max-h-[min(24rem,var(--radix-select-content-available-height))] data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
              options.className
            )
          )
        ),
        open
      )
        .attr("style", `display:flex;flex-direction:column;outline:none;${radixVars("select", parts.side, parts.align)}`)
        .attr("inert", undefined)
        .children(
          h.div
            .attr("class", "flex min-h-0 flex-col")
            .attr(
              "style",
              cssText("transform-origin: var(--radix-select-content-transform-origin)", firstStyle(spring))
            )
            .onMount(motion(spring))
            .children(
              parts.list(
                h.div
                  .attr("class", "p-1 w-full min-w-[var(--radix-select-trigger-width)]")
                  .attr("data-radix-select-viewport", "")
                  .attr("style", "position: relative; flex: 1 1 0%; overflow: hidden auto;")
              ).children(...(children as any))
            )
        )
      // Radix's root draws no element: the backdrop and the positioner hold
      // what the portal holds.
      return h.div
        .attr("class", "contents")
        .onMount(HighlightFirst({}))
        .children(
          parts.backdrop(h.div.attr("style", `${reset};position:fixed;inset:0;width:auto;height:auto`)),
          parts.positioner(h.div.attr("style", `${reset};${positionerBox}`)).children(popup)
        ) as any
    },
    group: (id, ...children) => parts.group({ element: h.div, group: id }).children(...(children as any)),
    label: (group, options = {}, ...children) =>
      parts
        .groupLabel({
          element: h.div.attr("class", cn("py-1.5 pl-8 pr-2 text-sm font-semibold", options.className)),
          group
        })
        .children(...(children as any)),
    item: ({ value, className }, ...children) =>
      parts
        .item({
          element: h.div.attr(
            "class",
            cn(
              "relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
              className
            )
          ),
          value
        })
        .attr("data-state", parts.selected === value ? "checked" : "unchecked")
        .children(
          h.span
            .attr("class", "absolute left-2 flex h-3.5 w-3.5 items-center justify-center")
            .children(
              parts.itemIndicator({ element: h.span, value })?.children(check(h, "m5 13l4 4L19 7", "h-4 w-4")) ?? ""
            ),
          parts.itemText(h.div).children(...((children.length > 0 ? children : [labels.get(value) ?? value]) as any))
        ) as any,
    separator: (options = {}) =>
      parts.separator(h.div.attr("class", cn("-mx-1 my-1 h-px bg-muted", options.className))) as any
  }
}

export { Select }
