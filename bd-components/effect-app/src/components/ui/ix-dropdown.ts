import { Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { reactTaskCommand } from "@/lib/react-task"
import { behavior, freeze } from "./_motion-overlay"
import { presenceMount, type PresenceReport } from "./_motion-steps"

const EASE = [0.23, 1, 0.32, 1] as const
const EXIT = [0.4, 0, 1, 1] as const
const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const
const NUDGE = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const
const NONE = { duration: 0 } as const
const SLIDE = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const
const OPEN = { type: "spring", stiffness: 620, damping: 38, mass: 0.6 } as const
const ROW_H = 32
const TYPEAHEAD_DELAY = 600

export interface DropdownItem {
  readonly value: string
  readonly label: string
  readonly hint?: string | undefined
  readonly disabled?: boolean | undefined
}

const ItemSchema = Schema.Struct({
  value: Schema.String,
  label: Schema.String,
  hint: Schema.optional(Schema.String),
  disabled: Schema.optional(Schema.Boolean)
})

const DropdownMessage = UiSchema.TaggedEnum({
  TriggerClicked: {},
  TriggerKey: { key: Schema.String },
  ListKey: { key: Schema.String },
  /** The pointer moved over an item: applied a task later (`HoverApplied`), as React renders it. */
  Entered: { index: Schema.Number },
  HoverApplied: { index: Schema.Number },
  Clicked: { index: Schema.Number },
  CloseRequested: { restore: Schema.Boolean },
  BufferCleared: { seq: Schema.Number },
  Scrolled: {},
  Shown: {},
  Exited: {}
})

const HoverTask = reactTaskCommand("IxDropdownHoverTask", { index: Schema.Number }, ({ index }) =>
  DropdownMessage.HoverApplied({ index }))

export const DropdownEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String }
})

/**
 * What `useDropdown` does besides state, on the root element: focus on the
 * list as it opens, back to the trigger when a close asks for it, the
 * highlighted row scrolled into view after a key moved it, a press outside
 * or the window losing focus closing the list, and the typeahead buffer
 * clearing after a pause.
 */
const DropdownEffects = behavior(
  "IxDropdownEffects",
  {
    open: Schema.Boolean,
    active: Schema.Number,
    viaKey: Schema.Boolean,
    triggerSeq: Schema.Number,
    bufferSeq: Schema.Number,
    buffer: Schema.Boolean
  },
  ({ node: root, args, send }) => {
    let current = args
    let last: typeof args | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let undoDismiss: (() => void) | undefined
    const trigger = () => root.firstElementChild as HTMLElement | null
    const list = () => root.querySelector<HTMLElement>("[role=listbox]")

    const run = (prev: typeof args | undefined, next: typeof args) => {
      const openChanged = prev === undefined || prev.open !== next.open
      current = next
      if (openChanged) {
        undoDismiss?.()
        undoDismiss = undefined
        if (next.open) {
          list()?.focus()
          const onDown = (event: PointerEvent) => {
            if (!(event.target instanceof Node && root.contains(event.target))) {
              send(DropdownMessage.CloseRequested({ restore: false }))
            }
          }
          const onWindowBlur = () => send(DropdownMessage.CloseRequested({ restore: false }))
          document.addEventListener("pointerdown", onDown, true)
          window.addEventListener("blur", onWindowBlur)
          undoDismiss = () => {
            document.removeEventListener("pointerdown", onDown, true)
            window.removeEventListener("blur", onWindowBlur)
          }
        }
      }
      if (prev !== undefined && prev.triggerSeq !== next.triggerSeq) trigger()?.focus()
      if ((openChanged || (prev !== undefined && prev.active !== next.active)) && next.open && next.active >= 0 && next.viaKey) {
        root.querySelectorAll<HTMLElement>("[role=option]")[next.active]?.scrollIntoView({ block: "nearest" })
        send(DropdownMessage.Scrolled())
      }
      if (prev !== undefined && prev.bufferSeq !== next.bufferSeq && next.buffer) {
        if (timer !== undefined) clearTimeout(timer)
        const seq = next.bufferSeq
        timer = setTimeout(() => send(DropdownMessage.BufferCleared({ seq })), TYPEAHEAD_DELAY)
      }
    }
    run(undefined, args)
    last = args

    const cleanup = (() => {
      if (timer !== undefined) clearTimeout(timer)
      undoDismiss?.()
    }) as (() => void) & { update?: (next: typeof args) => void }
    cleanup.update = (next) => {
      const previous = last
      last = next
      run(previous, next)
    }
    return cleanup
  },
  { restart: "update" }
)

const stepFrom = (items: ReadonlyArray<DropdownItem>, from: number, dir: 1 | -1) => {
  const n = items.length
  if (n === 0) return -1
  let i = from
  for (let k = 0; k < n; k++) {
    i = (i + dir + n) % n
    if (!items[i].disabled) return i
  }
  return from
}

const edgeOf = (items: ReadonlyArray<DropdownItem>, dir: 1 | -1) =>
  stepFrom(items, dir === 1 ? -1 : items.length, dir)

type Draft = any

const DropdownState = Html.component({
  name: "IxDropdown",
  props: Schema.Struct({
    items: Schema.Array(ItemSchema),
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    disabled: Schema.Boolean
  }),
  model: Schema.Struct({
    internal: Schema.NullOr(Schema.String),
    open: Schema.Boolean,
    active: Schema.Number,
    viaKey: Schema.Boolean,
    buffer: Schema.String,
    bufferSeq: Schema.Number,
    triggerSeq: Schema.Number,
    session: Schema.Number,
    shown: Schema.Boolean
  }),
  message: DropdownMessage,
  events: DropdownEvents
}).make({
  init: ($) => ({
    internal: $.props.defaultValue ?? null,
    open: false,
    active: -1,
    viaKey: false,
    buffer: "",
    bufferSeq: 0,
    triggerSeq: 0,
    session: 0,
    shown: false
  }),
  update: (() => {
    const selectedIndexOf = ($: Draft) => {
      const items: ReadonlyArray<DropdownItem> = $.props.items
      const selected = $.props.value !== undefined ? $.props.value : $.model.internal
      return items.findIndex((it) => it.value === selected)
    }
    const openMenu = ($: Draft, index?: number) => {
      const items: ReadonlyArray<DropdownItem> = $.props.items
      if ($.props.disabled || items.length === 0) return $.model
      const selectedIndex = selectedIndexOf($)
      const usable = selectedIndex >= 0 && !items[selectedIndex].disabled
      return $.evolve({
        viaKey: true,
        active: index ?? (usable ? selectedIndex : edgeOf(items, 1)),
        open: true,
        session: (n: number) => n + 1
      })
    }
    const close = ($: Draft, restore: boolean) => {
      const draft = $.evolve({ buffer: "", open: false, active: -1 })
      return restore ? draft.evolve({ triggerSeq: (n: number) => n + 1 }) : draft
    }
    const select = ($: Draft, index: number) => {
      const items: ReadonlyArray<DropdownItem> = $.props.items
      const item = items[index]
      if (item === undefined || item.disabled) return $.model
      const draft = $.props.value === undefined ? $.evolve({ internal: item.value }) : $
      return close(draft.emit(DropdownEvents.ValueChanged({ value: item.value })), true)
    }
    const typeahead = ($: Draft, char: string) => {
      const items: ReadonlyArray<DropdownItem> = $.props.items
      const buffer = $.model.buffer + char.toLowerCase()
      const draft = $.evolve({ buffer, bufferSeq: (n: number) => n + 1 })
      const n = items.length
      const from = $.model.active < 0 ? 0 : $.model.active
      const start = buffer.length > 1 ? from : from + 1
      for (let k = 0; k < n; k++) {
        const i = (start + k) % n
        const it = items[i]
        if (!it.disabled && it.label.toLowerCase().startsWith(buffer)) {
          return draft.evolve({ viaKey: true, active: i })
        }
      }
      return draft
    }
    return {
      TriggerClicked: ($: Draft) => ($.model.open ? close($, true) : openMenu($)),
      TriggerKey: ($: Draft, { key }: { key: string }) =>
        key === "ArrowUp" ? openMenu($, edgeOf($.props.items, -1)) : openMenu($),
      ListKey: ($: Draft, { key }: { key: string }) => {
        const items: ReadonlyArray<DropdownItem> = $.props.items
        if (key === "ArrowDown" || key === "ArrowUp") {
          return $.evolve({ viaKey: true, active: stepFrom(items, $.model.active, key === "ArrowDown" ? 1 : -1) })
        }
        if (key === "Home" || key === "End") {
          return $.evolve({ viaKey: true, active: edgeOf(items, key === "Home" ? 1 : -1) })
        }
        if (key === "Enter" || key === " ") return select($, $.model.active)
        if (key === "Escape" || key === "Tab") return close($, true)
        return typeahead($, key)
      },
      Entered: ($: Draft, { index }: { index: number }) => {
        const items: ReadonlyArray<DropdownItem> = $.props.items
        if (items[index]?.disabled) return $.model
        return $.run(HoverTask.make({ index }))
      },
      HoverApplied: ($: Draft, { index }: { index: number }) => {
        if ($.model.active === index && !$.model.viaKey) return $.model
        return $.evolve({ viaKey: false, active: index })
      },
      Clicked: ($: Draft, { index }: { index: number }) => select($, index),
      CloseRequested: ($: Draft, { restore }: { restore: boolean }) => close($, restore),
      BufferCleared: ($: Draft, { seq }: { seq: number }) =>
        seq === $.model.bufferSeq ? $.evolve({ buffer: "" }) : $.model,
      Scrolled: ($: Draft) => ($.model.viaKey ? $.evolve({ viaKey: false }) : $.model),
      Shown: ($: Draft) => $.evolve({ shown: true }),
      Exited: ($: Draft) => $.evolve({ shown: false })
    }
  })() as any,
  parts: (p, model) => {
    const items = p.props.items as ReadonlyArray<DropdownItem>
    const selected = p.props.value !== undefined ? p.props.value : model.internal
    const selectedIndex = items.findIndex((it) => it.value === selected)
    const reduced = reducedMotion()
    return {
      open: model.open,
      active: model.active,
      session: model.session,
      selectedIndex,
      selectedItem: selectedIndex >= 0 ? items[selectedIndex] : null,
      rendered: model.open || model.shown,
      root: p.part((b: any) =>
        b.onMount(
          DropdownEffects({
            open: model.open,
            active: model.active,
            viaKey: model.viaKey,
            triggerSeq: model.triggerSeq,
            bufferSeq: model.bufferSeq,
            buffer: model.buffer !== ""
          }).pipe(Mount.map((message: unknown) => message))
        )
      ),
      trigger: p.part((b: any) =>
        b
          .on("click", DropdownMessage.TriggerClicked())
          .on(
            "keydown",
            ({ key }: { key: string }) =>
              key === "ArrowDown" || key === "Enter" || key === " " || key === "ArrowUp"
                ? DropdownMessage.TriggerKey({ key })
                : undefined,
            { preventDefault: true }
          )
      ),
      menu: p.part((b: any) =>
        b.onMount(
          presenceMount(model.open, {
            initial: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -8 },
            animate: { opacity: 1, scale: 1, y: 0 },
            exit: { opacity: 0, scale: 0.97, y: -6 },
            transition: reduced ? NONE : { ...OPEN, opacity: { duration: 0.12, ease: EASE } },
            exitTransition: reduced ? NONE : { duration: 0.12, ease: EXIT }
          }).pipe(
            Mount.map((report: PresenceReport) =>
              report._tag === "Entered" ? DropdownMessage.Shown() : DropdownMessage.Exited()
            )
          )
        )
      ),
      list: p.part((b: any) =>
        b.on(
          "keydown",
          ({ key, ctrl, alt, meta }: { key: string; ctrl: boolean; alt: boolean; meta: boolean }) =>
            key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End" || key === "Enter" ||
              key === " " || key === "Escape" || key === "Tab" ||
              (key.length === 1 && !meta && !ctrl && !alt)
              ? DropdownMessage.ListKey({ key })
              : undefined,
          { preventDefault: true }
        )
      ),
      item: p.part((b: any, index: number) =>
        b
          .on("pointermove", DropdownMessage.Entered({ index }))
          .on("click", DropdownMessage.Clicked({ index }))
      )
    }
  }
})

export interface DropdownOptions<M> {
  /** Tells two dropdowns in one view apart. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<DropdownItem>
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onChange?: ((value: string) => M | undefined) | undefined
  readonly label?: string | undefined
  readonly placeholder?: string | undefined
  readonly disabled?: boolean | undefined
  readonly emptyLabel?: string | undefined
  readonly className?: string | undefined
}

/**
 * A select-style menu: arrow keys, Home and End, typeahead, a highlight that
 * slides between rows, and a list that springs open.
 */
export const Dropdown = <M>(h: Html.H<M>, options: DropdownOptions<M>) => {
  const uid = h.id("ix-dropdown", options.key)
  const listId = `${uid}-list`
  const label = options.label ?? "Options"
  const placeholder = options.placeholder ?? "Select an option"
  const emptyLabel = options.emptyLabel ?? "Nothing to choose"
  const className = options.className ?? ""
  const reduced = reducedMotion()
  const cell = reduced ? NONE : CELL
  return DropdownState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      items: options.items.map((item) => ({
        value: item.value,
        label: item.label,
        ...(item.hint === undefined ? {} : { hint: item.hint }),
        ...(item.disabled === undefined ? {} : { disabled: item.disabled })
      })),
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      disabled: options.disabled ?? false
    },
    onEmit: { ValueChanged: ({ value }: { value: string }) => options.onChange?.(value) },
    view: (parts: any) => {
      const open: boolean = parts.open
      const active: number = parts.active
      const session: number = parts.session
      const selectedItem: DropdownItem | null = parts.selectedItem
      const chevron = {
        initial: false as const,
        animate: { rotate: open ? 180 : 0 },
        transition: reduced ? NONE : NUDGE
      }
      const highlight = {
        initial: false as const,
        animate: { y: active < 0 ? 0 : active * ROW_H, opacity: active < 0 ? 0 : 1 },
        transition: reduced ? NONE : { ...SLIDE, opacity: { duration: 0.1, ease: EASE } }
      }
      const menuFirst = firstStyle({
        initial: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -8 }
      })
      return parts.root(
        h.div.attr("class", `relative inline-block text-left ${className}`)
      ).children(
        parts.trigger(
          h.button
            .attr("type", "button")
            .attr("disabled", options.disabled ? "" : undefined)
            .attr("aria-haspopup", "listbox")
            .attr("aria-expanded", `${open}`)
            .attr("aria-controls", open ? listId : undefined)
            .attr(
              "class",
              `flex h-9 select-none items-center gap-2 whitespace-nowrap rounded-md border border-border bg-card px-3 text-[0.8125rem] font-medium text-foreground outline-none transition-[box-shadow,border-color] duration-fast focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 disabled:opacity-50 ${
                open ? "shadow-inner" : "shadow-sm hover:border-foreground/30"
              }`
            )
        ).children(
          h.span.attr("class", "sr-only").children(`${label}: ${selectedItem ? selectedItem.label : placeholder}`),
          h.span.attr("aria-hidden", "true").children(label),
          (h.svg as any)
            .attrs({
              "aria-hidden": "true",
              viewBox: "0 0 12 12",
              class: "size-3 shrink-0 text-muted-foreground"
            })
            .style(freeze(uid, "chevron", () => firstStyle(chevron)))
            .onMount(motion(chevron))
            .children(
              (h as any).path.attrs({
                d: "M3 4.75 6 7.75 9 4.75",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "1.4",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
              })
            )
        ),
        parts.rendered
          ? parts.menu(
            h.div
              .key("menu")
              .attr(
                "class",
                "absolute left-0 top-[calc(100%+0.375rem)] z-50 min-w-[14rem] whitespace-nowrap rounded-lg border border-border bg-card p-[0.3125rem] text-card-foreground shadow-lg"
              )
              .style({ transformOrigin: "top left", ...menuFirst })
          ).children(
            parts.list(
              h.ul
                .attr("id", listId)
                .attr("role", "listbox")
                .attr("tabindex", "-1")
                .attr("aria-activedescendant", active >= 0 ? `${uid}-opt-${active}` : undefined)
                .attr("aria-label", label)
                .attr("class", "relative max-h-[13.5rem] overflow-y-auto outline-none [scrollbar-gutter:stable]")
            ).children(
              h.span
                .key("highlight")
                .attr("aria-hidden", "true")
                .attr("class", "pointer-events-none absolute inset-x-0 top-0 h-8 rounded-md bg-muted")
                .style(freeze(uid, `highlight:${session}`, () => firstStyle(highlight)))
                .onMount(motion(highlight)),
              options.items.map((item, i) => {
                const isActive = i === active && !item.disabled
                const picked = i === parts.selectedIndex
                const check = {
                  initial: false as const,
                  animate: { opacity: picked ? 1 : 0, scale: picked ? 1 : 0.7 },
                  transition: cell
                }
                return parts.item(
                  h.li
                    .key(item.value)
                    .attr("id", `${uid}-opt-${i}`)
                    .attr("role", "option")
                    .attr("aria-selected", `${picked}`)
                    .attr("aria-disabled", item.disabled ? "true" : undefined)
                    .attr(
                      "class",
                      `relative flex h-8 cursor-default select-none items-center rounded-md px-2.5 text-[0.8125rem] ${
                        item.disabled ? "text-muted-foreground/70" : isActive ? "text-foreground" : "text-foreground/80"
                      }`
                    ),
                  i
                ).children(
                  h.span
                    .attr("class", "relative flex min-w-0 flex-1 items-center gap-3")
                    .children(
                      h.span.attr("class", "truncate").children(item.label),
                      item.hint
                        ? h.span
                          .attr("class", "ml-auto shrink-0 font-mono text-[0.6563rem] text-muted-foreground")
                          .children(item.hint)
                        : null
                    ),
                  h.span
                    .attr("aria-hidden", "true")
                    .attr("class", "relative ml-2 flex size-[0.875rem] shrink-0 items-center justify-center")
                    .style(freeze(uid, `check:${session}:${item.value}`, () => firstStyle(check)))
                    .onMount(motion(check))
                    .children(
                      (h.svg as any)
                        .attrs({ viewBox: "0 0 14 14", class: "size-[0.875rem]" })
                        .children(
                          (h as any).path.attrs({
                            d: "M3 7.4 5.8 10.2 11 4.4",
                            fill: "none",
                            stroke: "currentColor",
                            "stroke-width": "1.5",
                            "stroke-linecap": "round",
                            "stroke-linejoin": "round"
                          })
                        )
                    )
                )
              }),
              options.items.length === 0
                ? h.li
                  .key("empty")
                  .attr("role", "presentation")
                  .attr("class", "flex h-8 items-center px-2.5 text-[0.8125rem] text-muted-foreground")
                  .children(emptyLabel)
                : null
            )
          )
          : null
      )
    }
  } as any)
}
// touched
