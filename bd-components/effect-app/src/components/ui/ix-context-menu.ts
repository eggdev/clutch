import { Schema } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, reducedMotion } from "@/lib/motion"
import { behavior, clamp, showTopLayer } from "./_motion-overlay"

import { presenceMount, type PresenceReport } from "./_motion-steps"

/** The menu is a manual popover: the user agent centers it with auto margins unless its other insets are released. */
const menuTopLayerStyle = { right: "auto", bottom: "auto", margin: "0", height: "auto" } as const

const EASE = [0.23, 1, 0.32, 1] as const
const EXIT = [0.4, 0, 1, 1] as const

const ITEM_H = 32
const SEP_H = 9
const PAD = 5
const BORDER = 1

export type ContextMenuItem<M = any> =
  | { readonly id: string; readonly type: "separator" }
  | {
    readonly id: string
    readonly type?: "item"
    readonly label: string
    readonly shortcut?: string | undefined
    /** Content drawn in the icon slot. */
    readonly icon?: any
    readonly disabled?: boolean | undefined
    /** The item's own `onSelect(id)`; it runs before the menu's `onSelect`. */
    readonly onSelect?: ((id: string) => M | undefined) | undefined
  }

const Placement = Schema.Struct({
  left: Schema.Number,
  top: Schema.Number,
  width: Schema.Number,
  maxHeight: Schema.Number,
  transformOrigin: Schema.String
})

const ItemData = Schema.Struct({
  id: Schema.String,
  separator: Schema.Boolean,
  label: Schema.String,
  disabled: Schema.Boolean
})

const ContextMessage = UiSchema.TaggedEnum({
  OpenRequested: { x: Schema.Number, y: Schema.Number, keyboard: Schema.Boolean },
  CloseRequested: { restore: Schema.Boolean },
  SetActive: { index: Schema.Number },
  Chose: { index: Schema.Number },
  Shown: {},
  Exited: {}
})

export const ContextMenuEvents = UiSchema.TaggedEnum({
  /** The chosen item's own `onSelect`. */
  ItemSelected: { id: Schema.String },
  /** The menu's `onSelect`. */
  Selected: { id: Schema.String }
})

/**
 * `useContextMenu` besides state, on a wrapper that holds the trigger and the
 * menu. On the trigger: the context menu event, the keys that ask for a menu,
 * and a long press that opens one on touch. On the menu: pointer and click
 * handling per row, arrow keys, Home, End, Tab and typeahead. On the document:
 * a press outside, scrolling, Escape, resize and blur close it. Focus goes to
 * the active row (or the menu), and back to the trigger when a close asks.
 */
const ContextEffects = behavior(
  "IxContextEffects",
  {
    open: Schema.Boolean,
    disabled: Schema.Boolean,
    holdDuration: Schema.Number,
    moveTolerance: Schema.Number,
    active: Schema.Number,
    focusSeq: Schema.Number,
    items: Schema.String
  },
  ({ node: wrap, args, send }) => {
    const trigger = wrap.firstElementChild as HTMLElement
    const menu = () => wrap.querySelector<HTMLElement>("[role=menu]")
    let current = args
    let last: typeof args | undefined
    let data: ReadonlyArray<typeof ItemData.Type> = JSON.parse(args.items)
    let steps: ReadonlyArray<number> = []
    const computeSteps = () => {
      steps = data.flatMap((item, index) => (!item.separator && !item.disabled ? [index] : []))
    }
    computeSteps()

    let opened = args.open
    let hold: ReturnType<typeof setTimeout> | null = null
    let holdFrom: { x: number; y: number } | null = null
    let swallowClick = false
    let pressed = -1
    let query = ""
    let queryTimer: ReturnType<typeof setTimeout> | null = null

    const clearHold = () => {
      if (hold !== null) clearTimeout(hold)
      hold = null
      holdFrom = null
    }
    const openAt = (x: number, y: number, keyboard: boolean) => {
      opened = true
      pressed = -1
      send(ContextMessage.OpenRequested({ x, y, keyboard }))
    }
    const close = (restore: boolean) => {
      clearHold()
      if (!opened) return
      opened = false
      send(ContextMessage.CloseRequested({ restore }))
    }

    // --- the trigger ---
    const onContextMenu = (event: MouseEvent) => {
      if (current.disabled) return
      event.preventDefault()
      event.stopPropagation()
      clearHold()
      openAt(event.clientX, event.clientY, false)
    }
    const onTriggerKeyDown = (event: KeyboardEvent) => {
      if (current.disabled || opened) return
      const wants = event.key === "ContextMenu" || (event.shiftKey && event.key === "F10") ||
        (event.key === "Enter" && event.target === trigger)
      if (!wants) return
      event.preventDefault()
      const rect = trigger.getBoundingClientRect()
      openAt(Math.round(rect.left + 14), Math.round(rect.top + 14), true)
    }
    const onTriggerPointerDown = (event: PointerEvent) => {
      if (current.disabled || event.pointerType === "mouse" || opened) return
      const x = event.clientX
      const y = event.clientY
      holdFrom = { x, y }
      hold = setTimeout(() => {
        hold = null
        swallowClick = true
        navigator.vibrate?.(10)
        openAt(x, y, false)
      }, current.holdDuration)
    }
    const onTriggerPointerMove = (event: PointerEvent) => {
      const from = holdFrom
      if (hold === null || !from) return
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > current.moveTolerance) clearHold()
    }
    const onTriggerClick = (event: MouseEvent) => {
      if (!swallowClick) return
      swallowClick = false
      event.preventDefault()
      event.stopPropagation()
    }
    trigger.addEventListener("contextmenu", onContextMenu)
    trigger.addEventListener("keydown", onTriggerKeyDown)
    trigger.addEventListener("pointerdown", onTriggerPointerDown)
    trigger.addEventListener("pointermove", onTriggerPointerMove)
    trigger.addEventListener("pointerup", clearHold)
    trigger.addEventListener("pointercancel", clearHold)
    trigger.addEventListener("pointerleave", clearHold)
    trigger.addEventListener("click", onTriggerClick)

    // --- the menu, by delegation ---
    const rowOf = (event: Event): number => {
      const m = menu()
      const target = event.target
      if (m === null || !(target instanceof Element) || !m.contains(target)) return -2
      const item = target.closest("[role=menuitem]")
      if (item === null || item.parentElement !== m) return -1
      return Array.from(m.children).indexOf(item)
    }
    const inMenu = (event: Event) => {
      const m = menu()
      return m !== null && event.target instanceof Node && m.contains(event.target)
    }
    const step = (dir: 1 | -1) => {
      if (steps.length === 0) return
      const at = steps.indexOf(current.active)
      send(
        ContextMessage.SetActive({
          index: at === -1
            ? (dir === 1 ? steps[0] : steps[steps.length - 1])
            : steps[(at + dir + steps.length) % steps.length]
        })
      )
    }
    const edge = (which: "first" | "last") => {
      if (steps.length === 0) return
      send(ContextMessage.SetActive({ index: which === "first" ? steps[0] : steps[steps.length - 1] }))
    }
    const typeahead = (char: string) => {
      query += char.toLowerCase()
      if (queryTimer !== null) clearTimeout(queryTimer)
      queryTimer = setTimeout(() => {
        query = ""
      }, 600)
      const from = steps.indexOf(current.active) + 1
      for (let k = 0; k < steps.length; k += 1) {
        const index = steps[(from + k) % steps.length]
        if (data[index].label.toLowerCase().startsWith(query)) {
          send(ContextMessage.SetActive({ index }))
          return
        }
      }
    }
    const onMove = (event: PointerEvent) => {
      const index = rowOf(event)
      if (index < 0) return
      if (current.active === index || !steps.includes(index)) return
      send(ContextMessage.SetActive({ index }))
    }
    const onDown = (event: PointerEvent) => {
      const index = rowOf(event)
      if (index >= 0) pressed = index
    }
    const onClick = (event: MouseEvent) => {
      const index = rowOf(event)
      if (index < 0) return
      if (event.detail !== 0 && pressed !== index) return
      pressed = -1
      if (!steps.includes(index)) return
      opened = false
      clearHold()
      send(ContextMessage.Chose({ index }))
    }
    const onMenuKeyDown = (event: KeyboardEvent) => {
      if (!inMenu(event)) return
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault()
        step(event.key === "ArrowDown" ? 1 : -1)
        return
      }
      if (event.key === "Home" || event.key === "End") {
        event.preventDefault()
        edge(event.key === "Home" ? "first" : "last")
        return
      }
      if (event.key === "Tab") {
        event.preventDefault()
        close(true)
        return
      }
      if (event.key.length === 1 && event.key !== " " && !event.metaKey && !event.ctrlKey && !event.altKey) {
        typeahead(event.key)
      }
    }
    const onMenuContextMenu = (event: MouseEvent) => {
      if (inMenu(event)) event.preventDefault()
    }
    wrap.addEventListener("pointermove", onMove)
    wrap.addEventListener("pointerdown", onDown)
    wrap.addEventListener("click", onClick)
    wrap.addEventListener("keydown", onMenuKeyDown)
    wrap.addEventListener("contextmenu", onMenuContextMenu)

    // --- effects with dependencies ---
    let undoDocument: (() => void) | undefined
    const run = (prev: typeof args | undefined, next: typeof args) => {
      const openChanged = prev === undefined || prev.open !== next.open
      const focusChanged = prev === undefined || prev.open !== next.open || prev.active !== next.active
      if (prev !== undefined && prev.items !== next.items) {
        data = JSON.parse(next.items)
        computeSteps()
      }
      if (openChanged) {
        undoDocument?.()
        undoDocument = undefined
      }
      current = next
      opened = next.open || opened && prev !== undefined && prev.open === next.open
      if (openChanged) opened = next.open
      if (prev !== undefined && prev.focusSeq !== next.focusSeq) trigger.focus({ preventScroll: true })
      if (focusChanged && next.open) {
        const m = menu()
        // A manual popover is display:none until shown; focus needs it shown.
        if (m) showTopLayer(m)
        const node = next.active >= 0 ? (m?.children[next.active] as HTMLElement | undefined) : m
        node?.focus({ preventScroll: true })
        if (next.active >= 0) node?.scrollIntoView({ block: "nearest" })
      }
      if (openChanged && next.open) {
        const inside = (target: EventTarget | null) => target instanceof Node && (menu()?.contains(target) ?? false)
        const onDocDown = (event: PointerEvent) => {
          if (inside(event.target)) return
          if (event.button === 2 && event.target instanceof Node && trigger.contains(event.target)) return
          close(false)
        }
        const onScroll = (event: Event) => {
          if (inside(event.target)) return
          close(false)
        }
        const onKey = (event: KeyboardEvent) => {
          if (event.key !== "Escape") return
          event.preventDefault()
          event.stopPropagation()
          close(true)
        }
        const bail = () => close(false)
        document.addEventListener("pointerdown", onDocDown, true)
        document.addEventListener("scroll", onScroll, { capture: true, passive: true })
        document.addEventListener("keydown", onKey, true)
        window.addEventListener("resize", bail)
        window.addEventListener("blur", bail)
        undoDocument = () => {
          document.removeEventListener("pointerdown", onDocDown, true)
          document.removeEventListener("scroll", onScroll, { capture: true })
          document.removeEventListener("keydown", onKey, true)
          window.removeEventListener("resize", bail)
          window.removeEventListener("blur", bail)
        }
      }
    }
    run(undefined, args)
    last = args

    const cleanup = (() => {
      clearHold()
      if (queryTimer !== null) clearTimeout(queryTimer)
      undoDocument?.()
      trigger.removeEventListener("contextmenu", onContextMenu)
      trigger.removeEventListener("keydown", onTriggerKeyDown)
      trigger.removeEventListener("pointerdown", onTriggerPointerDown)
      trigger.removeEventListener("pointermove", onTriggerPointerMove)
      trigger.removeEventListener("pointerup", clearHold)
      trigger.removeEventListener("pointercancel", clearHold)
      trigger.removeEventListener("pointerleave", clearHold)
      trigger.removeEventListener("click", onTriggerClick)
      wrap.removeEventListener("pointermove", onMove)
      wrap.removeEventListener("pointerdown", onDown)
      wrap.removeEventListener("click", onClick)
      wrap.removeEventListener("keydown", onMenuKeyDown)
      wrap.removeEventListener("contextmenu", onMenuContextMenu)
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

const measure = (items: ReadonlyArray<typeof ItemData.Type>) => {
  let height = PAD * 2 + BORDER * 2
  for (const item of items) height += item.separator ? SEP_H : ITEM_H
  return height
}

const ContextState = Html.component({
  name: "IxContextMenu",
  props: Schema.Struct({
    items: Schema.Array(ItemData),
    width: Schema.Number,
    disabled: Schema.Boolean,
    margin: Schema.Number,
    holdDuration: Schema.Number,
    moveTolerance: Schema.Number
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    placement: Schema.NullOr(Placement),
    active: Schema.Number,
    // What the rows show while the menu fades out: the original keeps the
    // last rendered rows during an exit.
    shownActive: Schema.Number,
    focusSeq: Schema.Number,
    shown: Schema.Boolean
  }),
  message: ContextMessage,
  events: ContextMenuEvents
}).make({
  init: () => ({ open: false, placement: null, active: -1, shownActive: -1, focusSeq: 0, shown: false }),
  update: {
    OpenRequested: ($, { x, y, keyboard }) => {
      const items = $.props.items
      if ($.props.disabled || items.length === 0) return $.model
      const vw = document.documentElement.clientWidth
      const vh = document.documentElement.clientHeight
      const width = Math.min($.props.width, Math.max(160, vw - $.props.margin * 2))
      const cap = Math.max(ITEM_H + PAD * 2, vh - $.props.margin * 2)
      const h = Math.min(measure(items), cap)
      const left = clamp(x + width + $.props.margin <= vw ? x : x - width, $.props.margin, vw - width - $.props.margin)
      const top = clamp(y + h + $.props.margin <= vh ? y : y - h, $.props.margin, vh - h - $.props.margin)
      const first = items.findIndex((item) => !item.separator && !item.disabled)
      const active = keyboard ? first : -1
      return $.evolve({
        open: true,
        placement: {
          left,
          top,
          width,
          maxHeight: cap,
          transformOrigin: `${clamp(x - left, 0, width)}px ${clamp(y - top, 0, h)}px`
        },
        active,
        shownActive: active
      })
    },
    CloseRequested: ($, { restore }) => {
      if (!$.model.open) return $.model
      const draft = $.evolve({ open: false, active: -1 })
      return restore ? draft.evolve({ focusSeq: (n: number) => n + 1 }) : draft
    },
    SetActive: ($, { index }) => $.evolve({ active: index, shownActive: index }),
    Chose: ($, { index }) => {
      const item = $.props.items[index]
      if (item === undefined || item.separator || item.disabled) return $.model
      return $.evolve({ open: false, active: -1, focusSeq: (n: number) => n + 1 }).emit(
        ContextMenuEvents.ItemSelected({ id: item.id })
      ).emit(
        ContextMenuEvents.Selected({ id: item.id })
      )
    },
    Shown: ($) => $.evolve({ shown: true }),
    Exited: ($) => $.evolve({ shown: false })
  },
  parts: (p, model) => {
    const reduced = reducedMotion()
    return {
      open: model.open,
      placement: model.placement,
      active: model.open ? model.active : model.shownActive,
      rendered: model.open || model.shown,
      root: p.part((b: any) =>
        b.onMount(
          ContextEffects({
            open: model.open,
            disabled: p.props.disabled,
            holdDuration: p.props.holdDuration,
            moveTolerance: p.props.moveTolerance,
            active: model.active,
            focusSeq: model.focusSeq,
            items: JSON.stringify(p.props.items)
          }).pipe(Mount.map((message: unknown) => message))
        )
      ),
      menu: p.part((b: any) =>
        b.onMount(
          presenceMount(model.open, {
            initial: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 },
            animate: { opacity: 1, scale: 1 },
            exit: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 },
            transition: reduced ? { duration: 0 } : { duration: 0.2, ease: EASE },
            exitTransition: reduced ? { duration: 0 } : { duration: 0.14, ease: EXIT }
          }).pipe(
            Mount.map((report: PresenceReport) =>
              report._tag === "Entered" ? ContextMessage.Shown() : ContextMessage.Exited()
            )
          )
        )
      )
    }
  }
})

export interface ContextMenuOptions<M> {
  /** Tells two context menus in one view apart. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<ContextMenuItem<M>>
  readonly children?: any
  readonly onSelect?: ((id: string) => M | undefined) | undefined
  readonly label?: string | undefined
  readonly width?: number | undefined
  readonly disabled?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * A region with a menu at the pointer: right-click, Shift plus F10, the menu
 * key, or a long press on touch. Rows follow the pointer and the arrow keys.
 */
export const ContextMenu = <M>(h: Html.H<M>, options: ContextMenuOptions<M>) => {
  const uid = h.id("ix-context-menu", options.key)
  const menuId = `${uid}-menu`
  const label = options.label ?? "Context menu"
  const disabled = options.disabled ?? false
  const className = options.className ?? ""
  const reduced = reducedMotion()
  const hasIcons = options.items.some((item) => item.type !== "separator" && "icon" in item && item.icon)
  const firstPaint = firstStyle({ initial: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 } })
  return ContextState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      items: options.items.map((item) =>
        item.type === "separator"
          ? { id: item.id, separator: true, label: "", disabled: false }
          : { id: item.id, separator: false, label: item.label, disabled: item.disabled === true }
      ),
      width: options.width ?? 224,
      disabled,
      margin: 8,
      holdDuration: 460,
      moveTolerance: 8
    },
    onEmit: {
      ItemSelected: ({ id }: { id: string }) => {
        const item = options.items.find((candidate) => candidate.id === id)
        return item === undefined || item.type === "separator" ? undefined : item.onSelect?.(id)
      },
      Selected: ({ id }: { id: string }) => options.onSelect?.(id)
    },
    view: (parts: any) => {
      const open: boolean = parts.open
      const active: number = parts.active
      const placement = parts.placement as typeof Placement.Type | null
      return parts.root(h.div.attr("class", "contents")).children(
        h.div
          .attr("tabindex", disabled ? "-1" : "0")
          .attr("aria-haspopup", "menu")
          .attr("aria-expanded", `${open}`)
          .attr("aria-controls", open ? menuId : undefined)
          .attr("aria-describedby", `${uid}-hint`)
          .attr("class", `outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${className}`)
          .style({ touchAction: "manipulation", WebkitTouchCallout: "none" } as any)
          .children(
            (options.children ?? null) as any,
            h.span
              .attr("id", `${uid}-hint`)
              .attr("class", "sr-only")
              .children("Right-click, or press Shift plus F10, for options")
          ),
        parts.rendered && placement !== null
          ? parts.menu(
            h.div
              .key(menuId)
              .attr("id", menuId)
              .attr("role", "menu")
              .attr("tabindex", "-1")
              .attr("aria-orientation", "vertical")
              .attr("aria-label", label)
              .attr(
                "class",
                "overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-[0.3125rem] text-card-foreground shadow-lg outline-none"
              )
              .style({
                position: "fixed",
                left: `${placement.left}px`,
                top: `${placement.top}px`,
                width: `${placement.width}px`,
                maxHeight: `${placement.maxHeight}px`,
                transformOrigin: placement.transformOrigin,
                zIndex: "60",
                ...menuTopLayerStyle,
                ...firstPaint
              })
              .popover("manual", true)
          ).children(
            options.items.map((item, index) =>
              item.type === "separator"
                ? h.div.key(item.id).attr("class", "px-1 py-1").children(h.hr.attr("class", "h-px border-0 bg-border"))
                : h.button
                  .key(item.id)
                  .attr("type", "button")
                  .attr("role", "menuitem")
                  .attr("tabindex", "-1")
                  .attr("aria-disabled", item.disabled ? "true" : undefined)
                  .attr(
                    "class",
                    `flex h-[2rem] w-full cursor-default select-none items-center gap-2 rounded-md px-2.5 text-left text-[0.8125rem] outline-none ${
                      item.disabled ? "text-muted-foreground/70" : "text-foreground"
                    } ${active === index ? "bg-muted" : ""}`
                  )
                  .children(
                    hasIcons
                      ? h.span
                        .attr("aria-hidden", "true")
                        .attr("class", "grid size-4 shrink-0 place-items-center text-muted-foreground")
                        .children((item.icon ?? null) as any)
                      : null,
                    h.span.attr("class", "min-w-0 flex-1 truncate").children(item.label),
                    item.shortcut
                      ? h.span
                        .attr("aria-hidden", "true")
                        .attr("class", "shrink-0 font-mono text-[0.6563rem] tabular-nums text-muted-foreground")
                        .children(item.shortcut)
                      : null
                  )
            )
          )
          : null
      )
    }
  } as any)
}
