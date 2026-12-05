import { animate, type AnimationPlaybackControls } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema, type View } from "effect/ui"
import { Html } from "effect/ui/html"
import type { VariantProps } from "class-variance-authority"

import { firstStyle, motion, presence, springInteraction } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { PresenceDom } from "./_presence-dom"
import { RovingFocus } from "./_roving"
import type { toggleVariants } from "./toggle"

// -----------------------------------------------------------------------------
// State: Radix's ToggleGroup value (single: one value or none, multiple: a set)
// -----------------------------------------------------------------------------

const GroupMessage = UiSchema.TaggedEnum({
  ClickedItem: { value: Schema.String }
})

const GroupEvents = UiSchema.TaggedEnum({
  Changed: { value: Schema.Array(Schema.String) }
})

const ToggleGroupState = Html.component({
  name: "ToggleGroup",
  props: Schema.Struct({
    multiple: Schema.Boolean,
    value: Schema.optional(Schema.Array(Schema.String)),
    defaultValue: Schema.optional(Schema.Array(Schema.String)),
    disabled: Schema.optional(Schema.Boolean)
  }),
  model: Schema.Struct({ value: Schema.Array(Schema.String) }),
  message: GroupMessage,
  events: GroupEvents
}).make({
  init: ($) => ({ value: $.props.defaultValue ?? [] }),
  update: {
    ClickedItem: ($, { value }) => {
      const current = $.props.value ?? $.model.value
      const next = current.includes(value)
        ? $.props.multiple ? current.filter((v) => v !== value) : []
        : $.props.multiple ? [...current, value] : [value]
      return $.props.value === undefined
        ? $.evolve({ value: next }).emit(GroupEvents.Changed({ value: next }))
        : $.emit(GroupEvents.Changed({ value: next }))
    }
  },
  parts: (p, model) => ({
    value: p.props.value ?? model.value,
    item: p.part("button", (b, value: string) => b.on("click", GroupMessage.ClickedItem({ value })))
  })
})

// -----------------------------------------------------------------------------
// The single group's indicator leaving
// -----------------------------------------------------------------------------
//
// The original's `<AnimatePresence initial={false}>` keeps the indicator of an
// item that turns off in the DOM until `exit={{ opacity: 0 }}` has run with the
// spring. The live indicator here is the shared-layout one (it springs from the
// last item's box), and the renderer drops it with the item's state. This mount
// stands in for the exit: when the item turns off it appends a copy of the
// indicator to the button and fades it out, then removes it. If the item turns
// on again first, the copy goes at once and the live indicator takes over.

const IndicatorExit = Mount.make(
  "ToggleGroupIndicatorExit",
  { args: { on: Schema.Boolean, className: Schema.String } },
  (node: unknown, first, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const host: HTMLElement = node
      let on = first.on
      let ghost: HTMLElement | undefined
      let controls: AnimationPlaybackControls | undefined
      let generation = 0
      const drop = () => {
        generation++
        controls?.stop()
        ghost?.remove()
        ghost = undefined
      }
      yield* Effect.addFinalizer(() => Effect.sync(drop))
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.on && !on) drop()
          else if (!next.on && on) {
            drop()
            const id = generation
            const created = document.createElement("div")
            created.setAttribute("class", next.className)
            created.setAttribute("aria-hidden", "true")
            host.prepend(created)
            ghost = created
            controls = animate(created, { opacity: 0 }, springInteraction as never)
            controls.finished.then(
              () => {
                if (id === generation) drop()
              },
              () => undefined
            )
          }
          on = next.on
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

type KitParts = Parameters<Parameters<typeof ToggleGroupState>[1]["view"]>[0]

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

export interface ToggleGroupParts<M> {
  /** The pressed values. */
  readonly value: ReadonlyArray<string>
  /** `<ToggleGroup>`: the root `<div>`. Chain the items as children. */
  readonly root: (options?: { readonly className?: string | undefined }) => ReturnType<Html.H<M>["div"]["attr"]>
  /**
   * `<ToggleGroupItem value>`. Returns the label `<span>`: chain its children.
   * The button around it carries the indicator.
   */
  readonly item: (
    value: string,
    options?: {
      readonly className?: string | undefined
      readonly disabled?: boolean | undefined
      readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
    }
  ) => ReturnType<Html.H<M>["span"]["attr"]>
}

export interface ToggleGroupOptions<M, C> extends VariantProps<typeof toggleVariants> {
  /** Tells two groups in one view apart. */
  readonly key: string
  /** Defaults to `"multiple"` for an array value, else `"single"`. */
  readonly type?: "single" | "multiple" | undefined
  readonly multiple?: boolean | undefined
  readonly spacing?: string | undefined
  readonly value?: string | ReadonlyArray<string> | undefined
  readonly defaultValue?: string | ReadonlyArray<string> | undefined
  /** Single groups report a string (`""` for none), multiple groups an array. */
  readonly onValueChange?: ((value: string | Array<string>) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
  /** Attributes for the root, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  readonly view: (group: ToggleGroupParts<M>) => C
}

const asArray = (value: string | ReadonlyArray<string> | undefined): ReadonlyArray<string> | undefined =>
  value === undefined ? undefined : typeof value === "string" ? (value === "" ? [] : [value]) : value

/**
 * Radix `ToggleGroup` as the original draws it: a roving-focus group of
 * toggle buttons with a sliding (single) or fading (multiple) indicator.
 *
 * ```ts
 * ToggleGroup(h, {
 *   key: "align", type: "single", defaultValue: "center", attrs: { "aria-label": "Alignment" },
 *   view: (g) =>
 *     g.root().children(
 *       g.item("left").children("Left"),
 *       g.item("center").children("Center")
 *     )
 * })
 * ```
 */
const ToggleGroup = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: ToggleGroupOptions<M, C>) => {
  const type = options.multiple === true
    ? "multiple"
    : options.type ?? (Array.isArray(options.value) ? "multiple" : "single")
  const isSingle = type === "single"
  const uid = h.id("toggle-group", options.key)
  const value = asArray(options.value)
  const defaultValue = asArray(options.defaultValue)
  return ToggleGroupState(h, {
    key: options.key,
    props: {
      multiple: !isSingle,
      ...(value === undefined ? {} : { value }),
      ...(defaultValue === undefined ? {} : { defaultValue }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled })
    },
    onEmit: {
      Changed: ({ value: next }) =>
        options.onValueChange?.(isSingle ? (next[0] ?? "") : [...next])
    },
    view: (parts: KitParts) => options.view(styledParts(h, parts, { options, isSingle, uid }))
  })
}

const styledParts = <M, C>(
  h: Html.H<M>,
  parts: KitParts,
  context: { readonly options: ToggleGroupOptions<M, C>; readonly isSingle: boolean; readonly uid: string }
): ToggleGroupParts<M> => {
  const { options, isSingle, uid } = context
  return {
    value: parts.value,
    root: (rootOptions = {}) =>
      h.div
        .attr(
          "class",
          cn(
            "flex items-center rounded-[0.625rem] border border-border bg-secondary p-1",
            options.spacing === "0" ? "gap-0" : "gap-1",
            rootOptions.className ?? options.className
          )
        )
        .attrs({
          role: isSingle ? "radiogroup" : "toolbar",
          dir: "ltr",
          tabindex: "0",
          style: "outline:none",
          ...options.attrs
        })
        .onMount(RovingFocus({ selectOnArrow: false, loop: true })) as any,
    item: (value, itemOptions = {}) => {
      const on = parts.value.includes(value)
      const disabled = options.disabled === true || itemOptions.disabled === true
      const state = on ? "on" : "off"
      const indicatorClass = "absolute inset-0 rounded-lg bg-background shadow-sm"
      const single = { layoutId: `toggle-indicator-${uid}`, transition: springInteraction }
      const indicator = isSingle && on
        ? h.div.attr("class", indicatorClass).style(firstStyle(single)).onMount(motion(single))
        : null
      return h.span.attr("class", "relative z-10").forward((label: any) =>
        parts
          .item(
            h.button
              .attr(
                "class",
                cn(
                  "relative inline-flex items-center justify-center rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  "text-muted-foreground hover:text-foreground",
                  "data-[state=on]:text-foreground",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30",
                  "disabled:pointer-events-none disabled:opacity-50",
                  itemOptions.className
                )
              )
              .attrs({
                type: "button",
                ...(isSingle
                  ? { role: "radio", "aria-checked": on ? "true" : "false" }
                  : { "aria-pressed": on ? "true" : "false" }),
                "data-state": state,
                "data-disabled": disabled ? "" : undefined,
                "data-radix-collection-item": "",
                tabindex: "-1",
                ...itemOptions.attrs
              }),
            value
          )
          .disabled(disabled)
          .onMount(
            // The single group's indicator is the shared `layoutId` one above;
            // `IndicatorExit` draws its fade-out.
            isSingle
              ? IndicatorExit({ on, className: indicatorClass })
              : PresenceDom({
              present: !isSingle && on,
              spec: presence({
                present: !isSingle && on,
                initial: { opacity: 0, scale: 0.8 },
                animate: { opacity: 1, scale: 1 },
                exit: { opacity: 0, scale: 0.8 },
                transition: springInteraction,
                initialOnMount: false
              }).spec,
              tag: "div",
              className: indicatorClass
            })
          )
          .children(indicator, label)
      ) as any
    }
  }
}

export { ToggleGroup }
