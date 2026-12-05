import { Effect, Schema } from "effect"
import { Component, Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"
import { Tabs as KitTabs, TabsOrientation, TabsTab } from "effect/ui/kit"

import { firstStyle, motion, springInteraction } from "@/lib/motion"
import { cn } from "@/lib/utils"

// -----------------------------------------------------------------------------
// State: Radix's controllable state over the kit's controlled tabs
// -----------------------------------------------------------------------------

const TabsStateMessage = UiSchema.TaggedEnum({
  SelectedTab: { value: Schema.String }
})

export const TabsEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String }
})

/**
 * The tabs' state. Uncontrolled with `defaultValue`, as Radix's `Tabs`
 * defaults to, or controlled with `value` and the `ValueChanged` event.
 * `activationMode: "automatic"` (Radix's default) activates a tab when the
 * arrow keys focus it.
 */
export const TabsState = Html.component({
  name: "Tabs",
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    tabs: Schema.Array(TabsTab),
    orientation: Schema.optional(TabsOrientation),
    activationMode: Schema.optional(Schema.Literals(["automatic", "manual"]))
  }),
  model: Schema.Struct({ value: Schema.NullOr(Schema.String) }),
  message: TabsStateMessage,
  events: TabsEvents
}).make({
  init: ($) => ({ value: $.props.defaultValue ?? null }),
  update: {
    SelectedTab: ($, { value }) =>
      $.props.value === undefined
        ? $.evolve({ value }).emit(TabsEvents.ValueChanged({ value }))
        : $.emit(TabsEvents.ValueChanged({ value }))
  },
  parts: (p, model) =>
    p.child(KitTabs, {
      props: {
        value: p.props.value ?? model.value,
        tabs: p.props.tabs,
        activateOnFocus: (p.props.activationMode ?? "automatic") === "automatic",
        ...(p.props.orientation === undefined ? {} : { orientation: p.props.orientation })
      },
      onEmit: { Selected: ({ value }) => TabsStateMessage.SelectedTab({ value }) },
      parts: (tabs) => {
        const own = p.part(["button", "a"], (b, active: boolean) => b.onMount(RingOnActivate({ active })))
        return {
          ...tabs,
          tab: View.wrapPart(
            tabs.tab,
            <B extends Parameters<typeof tabs.tab>[0]["element"]>(options: { readonly element: B; readonly value: string }) =>
              tabs.tab({ element: own(options.element as any, (p.props.value ?? model.value) === options.value) as B, value: options.value })
          )
        }
      }
    })
})

/**
 * Radix's tab moves focus from script as the main button goes down, before
 * the browser's own focus. Chrome then decides \`:focus-visible\` as it does
 * for script focus (shown when nothing had focus before, for instance), so
 * the ring after a click matches the original's. A native mouse focus never
 * shows it.
 */
const RingOnActivate = Mount.make(
  "TabsFocusOnPress",
  { args: { active: Schema.Boolean } },
  (node: unknown) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const onMouseDown = (event: MouseEvent) => {
        if (event.button === 0 && !event.ctrlKey && !(node as HTMLButtonElement).disabled) node.focus()
      }
      yield* Effect.acquireRelease(
        Effect.sync(() => node.addEventListener("mousedown", onMouseDown)),
        () => Effect.sync(() => node.removeEventListener("mousedown", onMouseDown))
      )
      return yield* Effect.never
    }).pipe(Effect.scoped)
)

/**
 * Radix's \`RovingFocusGroup\` on the list: the list itself is a tab stop
 * (\`tabindex="0"\`) that hands keyboard focus to the active tab, takes mouse
 * focus when a disabled tab is pressed, and steps out of the way on
 * Shift+Tab so focus can leave the group backwards.
 */
const RovingGroup = Mount.make(
  "TabsRovingGroup",
  { args: {} },
  (node: unknown) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let clickFocus = false
      const tabs = () =>
        [...node.querySelectorAll<HTMLButtonElement>('[role="tab"]')].filter((tab) => !tab.disabled)
      const onMouseDown = () => {
        clickFocus = true
      }
      const onFocus = (event: FocusEvent) => {
        const fromClick = clickFocus
        clickFocus = false
        if (event.target !== node || fromClick) return
        const items = tabs()
        const target = items.find((tab) => tab.getAttribute("aria-selected") === "true") ?? items[0]
        target?.focus()
      }
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Tab" && event.shiftKey && event.target !== node) node.tabIndex = -1
      }
      const onFocusOut = (event: FocusEvent) => {
        if (!(event.relatedTarget instanceof Node && node.contains(event.relatedTarget))) node.tabIndex = 0
      }
      const listeners = [
        ["mousedown", onMouseDown],
        ["focus", onFocus],
        ["keydown", onKeyDown],
        ["focusout", onFocusOut]
      ] as const
      yield* Effect.acquireRelease(
        Effect.sync(() => listeners.forEach(([name, f]) => node.addEventListener(name, f as EventListener))),
        () => Effect.sync(() => listeners.forEach(([name, f]) => node.removeEventListener(name, f as EventListener)))
      )
      return yield* Effect.never
    }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

type KitParts = Parameters<Parameters<typeof TabsState>[1]["view"]>[0]

export interface TabsParts<M> {
  /** The active tab's value. */
  readonly value: string | null
  /** `<Tabs className>`: the root `<div>`. */
  readonly root: (options?: { readonly className?: string | undefined }) => ReturnType<Html.H<M>["div"]["attr"]>
  /** `<TabsList>`. */
  readonly list: (options?: { readonly className?: string | undefined }) => ReturnType<Html.H<M>["div"]["attr"]>
  /**
   * `<TabsTrigger value>`. Returns the label `<span>`: chain its children.
   * The trigger `<button>` around it carries the sliding indicator.
   */
  readonly trigger: (
    value: string,
    options?: { readonly className?: string | undefined }
  ) => ReturnType<Html.H<M>["span"]["attr"]>
  /** `<TabsContent value>`, or `undefined` while its tab is inactive. */
  readonly content: (
    value: string,
    options?: { readonly className?: string | undefined }
  ) => ReturnType<Html.H<M>["div"]["attr"]> | undefined
}

export interface TabsOptions<M, C> {
  /** Tells two `Tabs` in one view apart. */
  readonly key?: string | undefined
  readonly defaultValue?: string | undefined
  readonly value?: string | undefined
  readonly onValueChange?: ((value: string) => M | undefined) | undefined
  /** Every tab, in order: a value, or `{ value, disabled }`. */
  readonly tabs: ReadonlyArray<string | { readonly value: string; readonly disabled?: boolean | undefined }>
  readonly orientation?: "horizontal" | "vertical" | undefined
  readonly activationMode?: "automatic" | "manual" | undefined
  readonly view: (tabs: TabsParts<M>) => C
}

/**
 * Tabs with a sliding indicator (motion `layoutId`) behind the active
 * trigger.
 *
 * ```ts
 * Tabs(h, {
 *   defaultValue: "account",
 *   tabs: ["account", "password"],
 *   view: (t) =>
 *     t.root({ className: "w-[400px]" }).children(
 *       t.list().children(t.trigger("account").children("Account"), t.trigger("password").children("Password")),
 *       t.content("account")?.children("Make changes to your account here."),
 *       t.content("password")?.children("Change your password here.")
 *     )
 * })
 * ```
 */
const Tabs = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: TabsOptions<M, C>) => {
  const tabs = options.tabs.map((tab) =>
    typeof tab === "string" ? { value: tab } : tab.disabled === undefined ? { value: tab.value } : { value: tab.value, disabled: tab.disabled }
  )
  // React's useId: unique per Tabs instance on the page.
  const uid = h.id("tabs-indicator", options.key)
  return TabsState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      tabs,
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ...(options.orientation === undefined ? {} : { orientation: options.orientation }),
      ...(options.activationMode === undefined ? {} : { activationMode: options.activationMode })
    },
    onEmit: { ValueChanged: ({ value }) => options.onValueChange?.(value) },
    view: (parts: KitParts) =>
      options.view(styledParts(h, parts, uid, new Set(tabs.filter((tab) => tab.disabled === true).map((tab) => tab.value))))
  })
}

const styledParts = <M>(h: Html.H<M>, parts: KitParts, uid: string, disabled: ReadonlySet<string>): TabsParts<M> => {
  const orientation = parts.orientation
  return {
    value: parts.value,
    root: (options = {}) =>
      parts.root(h.div.attr("class", cn("", options.className) || undefined).attr("dir", "ltr")) as any,
    list: (options = {}) =>
      parts.list(
        h.div.attr(
          "class",
          cn(
            "inline-flex h-10 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground",
            options.className
          )
        )
      )
        .attr("aria-orientation", orientation)
        .attr("tabindex", "0")
        .attr("data-activation-direction", undefined)
        .style({ outline: "none" })
        .onMount(RovingGroup({})) as any,
    trigger: (value, options = {}) => {
      const active = parts.value === value
      const indicator = { layoutId: uid, transition: springInteraction }
      return h.span.attr("class", "relative z-10").forward((label: any) =>
        parts
          .tab({
            element: h.button
              .attr(
                "class",
                cn(
                  "relative inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-foreground",
                  options.className
                )
              )
              .attr("data-state", active ? "active" : "inactive")
              .attr("data-orientation", orientation),
            value
          })
          // Radix disables the button itself; the kit keeps a disabled tab
          // focusable and clears \`disabled\`, so set it after the part.
          .attr("disabled", disabled.has(value) ? "" : undefined)
          .children(
            active
              ? h.div
                .attr("class", "absolute inset-0 rounded-sm bg-background shadow-sm")
                .style(firstStyle(indicator))
                .onMount(motion(indicator))
              : null,
            label
          )
      ) as any
    },
    content: (value, options = {}) =>
      parts.panel({
        element: h.div
          .attr(
            "class",
            cn(
              "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              options.className
            )
          )
          .attr("data-state", parts.value === value ? "active" : "inactive")
          .attr("data-orientation", orientation),
        value
      }) as any
  }
}

export { Tabs }
