import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { Menu as KitMenu, MenuProps as KitMenuProps } from "effect/ui/kit"
import { animate } from "motion"

import { springInteraction } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior } from "./_menu-behavior"
import { popperDefaults, positionerBox, radixVars, stateAttrs } from "./_overlay"

// The shared engine of dropdown-menu, context-menu and menubar: Radix's menu
// over the kit's `Menu`. A menu is declared as data (items, groups, a submenu)
// because the kit needs every item up front; `renderMenu` turns it into the
// trigger and the content, with a nested `Menu` for each submenu.

// -----------------------------------------------------------------------------
// Nodes
// -----------------------------------------------------------------------------

type ClassOption = { readonly className?: string | undefined }

export interface ItemNode {
  readonly kind: "item"
  readonly value: string
  readonly label: string
  readonly disabled: boolean
  readonly inset: boolean
  readonly className: string | undefined
  readonly onSelect: (() => unknown) | undefined
  readonly children: ReadonlyArray<unknown>
}
export interface CheckboxNode {
  readonly kind: "checkbox"
  readonly value: string
  readonly label: string
  readonly checked: boolean
  readonly disabled: boolean
  readonly className: string | undefined
  readonly onCheckedChange: ((checked: boolean) => unknown) | undefined
  readonly children: ReadonlyArray<unknown>
}
export interface RadioNode {
  readonly kind: "radio"
  readonly value: string
  readonly label: string
  readonly disabled: boolean
  readonly className: string | undefined
  readonly children: ReadonlyArray<unknown>
}
export interface RadioGroupNode {
  readonly kind: "radioGroup"
  readonly value: string | undefined
  readonly onValueChange: ((value: string) => unknown) | undefined
  readonly nodes: ReadonlyArray<RadioNode>
}
export interface LabelNode {
  readonly kind: "label"
  readonly inset: boolean
  readonly className: string | undefined
  readonly children: ReadonlyArray<unknown>
}
export interface SeparatorNode {
  readonly kind: "separator"
  readonly className: string | undefined
}
export interface GroupNode {
  readonly kind: "group"
  readonly nodes: ReadonlyArray<MenuNode>
}
export interface SubNode {
  readonly kind: "sub"
  readonly value: string
  readonly label: string
  readonly disabled: boolean
  readonly inset: boolean
  readonly triggerClassName: string | undefined
  readonly contentClassName: string | undefined
  readonly trigger: ReadonlyArray<unknown>
  readonly nodes: ReadonlyArray<MenuNode>
}

/** One entry of a menu: what `DropdownMenuItem` and the other constructors return. */
export type MenuNode = ItemNode | CheckboxNode | RadioGroupNode | LabelNode | SeparatorNode | GroupNode | SubNode

const textOf = (children: ReadonlyArray<unknown>, fallback: string): string => {
  const text = children.find((child): child is string => typeof child === "string")
  return text === undefined ? fallback : text.trim()
}

type Handled<M> = (() => M | undefined) | undefined

export const item = <M>(
  options: ClassOption & {
    readonly value: string
    readonly label?: string | undefined
    readonly disabled?: boolean | undefined
    readonly inset?: boolean | undefined
    readonly onSelect?: Handled<M>
  },
  ...children: ReadonlyArray<unknown>
): MenuNode => ({
  kind: "item",
  value: options.value,
  label: options.label ?? textOf(children, options.value),
  disabled: options.disabled === true,
  inset: options.inset === true,
  className: options.className,
  onSelect: options.onSelect,
  children
})

export const checkboxItem = <M>(
  options: ClassOption & {
    readonly value: string
    readonly label?: string | undefined
    readonly checked: boolean
    readonly disabled?: boolean | undefined
    readonly onCheckedChange?: ((checked: boolean) => M | undefined) | undefined
  },
  ...children: ReadonlyArray<unknown>
): MenuNode => ({
  kind: "checkbox",
  value: options.value,
  label: options.label ?? textOf(children, options.value),
  checked: options.checked,
  disabled: options.disabled === true,
  className: options.className,
  onCheckedChange: options.onCheckedChange,
  children
})

export const radioItem = (
  options: ClassOption & {
    readonly value: string
    readonly label?: string | undefined
    readonly disabled?: boolean | undefined
  },
  ...children: ReadonlyArray<unknown>
): RadioNode => ({
  kind: "radio",
  value: options.value,
  label: options.label ?? textOf(children, options.value),
  disabled: options.disabled === true,
  className: options.className,
  children
})

export const radioGroup = <M>(
  options: { readonly value?: string | undefined; readonly onValueChange?: ((value: string) => M | undefined) | undefined },
  ...nodes: ReadonlyArray<RadioNode>
): MenuNode => ({ kind: "radioGroup", value: options.value, onValueChange: options.onValueChange, nodes })

export const label = (options: ClassOption & { readonly inset?: boolean | undefined }, ...children: ReadonlyArray<unknown>): MenuNode => ({
  kind: "label",
  inset: options.inset === true,
  className: options.className,
  children
})

export const separator = (options: ClassOption = {}): MenuNode => ({ kind: "separator", className: options.className })

export const group = (...nodes: ReadonlyArray<MenuNode>): MenuNode => ({ kind: "group", nodes })

export const sub = (
  options: {
    readonly value: string
    readonly label?: string | undefined
    readonly disabled?: boolean | undefined
    readonly inset?: boolean | undefined
    readonly triggerClassName?: string | undefined
    readonly contentClassName?: string | undefined
    /** The children of the sub trigger: its text. */
    readonly trigger: ReadonlyArray<unknown> | string
  },
  ...nodes: ReadonlyArray<MenuNode>
): MenuNode => {
  const trigger = typeof options.trigger === "string" ? [options.trigger] : options.trigger
  return {
    kind: "sub",
    value: options.value,
    label: options.label ?? textOf(trigger, options.value),
    disabled: options.disabled === true,
    inset: options.inset === true,
    triggerClassName: options.triggerClassName,
    contentClassName: options.contentClassName,
    trigger,
    nodes
  }
}

// -----------------------------------------------------------------------------
// Items for the kit
// -----------------------------------------------------------------------------

interface KitItem {
  readonly value: string
  readonly label: string
  readonly disabled?: boolean
  readonly checked?: boolean
}

const itemsOf = (nodes: ReadonlyArray<MenuNode>): ReadonlyArray<KitItem> =>
  nodes.flatMap((node): ReadonlyArray<KitItem> => {
    switch (node.kind) {
      case "item":
        return [{ value: node.value, label: node.label, ...(node.disabled ? { disabled: true } : {}) }]
      case "checkbox":
        return [{
          value: node.value,
          label: node.label,
          checked: node.checked,
          ...(node.disabled ? { disabled: true } : {})
        }]
      case "radioGroup":
        return node.nodes.map((radio) => ({
          value: radio.value,
          label: radio.label,
          checked: node.value === radio.value,
          ...(radio.disabled ? { disabled: true } : {})
        }))
      case "group":
        return itemsOf(node.nodes)
      case "sub":
        return [{ value: node.value, label: node.label, ...(node.disabled ? { disabled: true } : {}) }]
      default:
        return []
    }
  })

// -----------------------------------------------------------------------------
// The state: Radix's controllable `open` over the kit's menu, and the exit hold
// -----------------------------------------------------------------------------

const MenuMessage = UiSchema.TaggedEnum({
  RequestedOpen: { reason: Schema.String },
  RequestedClose: { reason: Schema.String },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) },
  Exited: {}
})

export const MenuEvents = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Boolean },
  Picked: { value: Schema.String, checked: Schema.optional(Schema.Boolean) }
})

const { open: _open, ...kitFields } = KitMenuProps.fields as Record<string, Schema.Top>

/**
 * `Menu`'s state: `open` / `defaultOpen` with `OpenChanged`, `Picked`, and
 * `exitMotion`: the popup is kept while the content plays its own exit (the
 * dropdown's spring), until its `MenuMotion` reports `Exited`.
 */
export const MenuState = Html.component({
  name: "MenuState",
  props: Schema.Struct({
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    exitMotion: Schema.optional(Schema.Boolean),
    ...kitFields
  }),
  model: Schema.Struct({ open: Schema.Boolean, held: Schema.Boolean }),
  message: MenuMessage,
  events: MenuEvents
} as any).make({
  init: ($: any) => ({ open: $.props.defaultOpen ?? false, held: false }),
  update: {
    RequestedOpen: ($: any) =>
      $.props.open === undefined
        ? $.evolve({ open: true, held: false }).emit(MenuEvents.OpenChanged({ open: true }))
        : $.evolve({ held: false }).emit(MenuEvents.OpenChanged({ open: true })),
    RequestedClose: ($: any) => {
      const open = $.props.open ?? $.model.open
      const held = open && $.props.exitMotion === true
      return $.props.open === undefined
        ? $.evolve({ open: false, held }).emit(MenuEvents.OpenChanged({ open: false }))
        : $.evolve({ held }).emit(MenuEvents.OpenChanged({ open: false }))
    },
    Picked: ($: any, { value, checked }: { value: string; checked?: boolean }) =>
      $.emit(MenuEvents.Picked({ value, ...(checked === undefined ? {} : { checked }) })),
    Exited: ($: any) => $.evolve({ held: false })
  },
  parts: (p: any, model: { open: boolean; held: boolean }) => {
    const {
      defaultOpen: _defaultOpen,
      exitMotion: _exitMotion,
      open: controlled,
      ...rest
    } = p.props
    const motionPart = p.part("div", (b: any, args: { open: boolean }) => b.onMount(MenuMotion(args)))
    return p.child(KitMenu, {
      props: { ...rest, open: controlled ?? model.open, holdExit: model.held },
      onEmit: (event: any) =>
        event._tag === "RequestedOpen"
          ? MenuMessage.RequestedOpen({ reason: event.reason ?? "trigger-press" })
          : event._tag === "RequestedClose"
          ? MenuMessage.RequestedClose({ reason: event.reason ?? "none" })
          : event._tag === "Picked"
          ? MenuMessage.Picked({ value: event.value, ...(event.checked === undefined ? {} : { checked: event.checked }) })
          : undefined,
      parts: (parts: object) => ({ ...parts, motion: motionPart, held: model.held })
    })
  }
} as any) as any

/**
 * The dropdown's content motion: a spring from `opacity: 0, scale: 0.95` on
 * mount, and back to it when `open` turns false, after which `Exited` is sent.
 */
const MenuMotion = behavior(
  "MenuMotion",
  { open: Schema.Boolean },
  ({ args, node, send }) => {
    let controls = animate(node, { opacity: 0, scale: 0.95 } as any, { duration: 0 } as never)
    controls = animate(node, { opacity: 1, scale: 1 } as any, springInteraction as never)
    let present = args.open
    let generation = 0
    const cleanup = () => controls.stop()
    cleanup.update = (next: { open: boolean }) => {
      if (present && !next.open) {
        present = false
        const id = ++generation
        controls.stop()
        controls = animate(node, { opacity: 0, scale: 0.95 } as any, springInteraction as never)
        controls.then(() => {
          if (id === generation) send({ _tag: "Exited" })
        })
      } else if (!present && next.open) {
        present = true
        generation++
        controls.stop()
        controls = animate(node, { opacity: 1, scale: 1 } as any, springInteraction as never)
      }
    }
    return cleanup
  },
  { restart: "update" }
)

/**
 * Radix's menu trigger opens on Enter, Space and ArrowDown only; the kit also
 * opens on ArrowUp (on the last item). Stops that key in the capture phase,
 * before the kit's handler sees it. Listens on the document, for the trigger inside `node`.
 */
const blockTriggerArrowUp = (node: HTMLElement): (() => void) => {
  const onKeyDown = (event: KeyboardEvent) => {
    const target = event.target
    if (
      event.key === "ArrowUp" && target instanceof HTMLElement && target.hasAttribute("data-menu-uid") &&
      target.getAttribute("aria-expanded") !== "true" && node.contains(target)
    ) event.stopPropagation()
  }
  // The runtime delegates from its root in the capture phase, so this
  // listener sits on the document, which runs first.
  const doc = node.ownerDocument
  doc.addEventListener("keydown", onKeyDown, true)
  return () => doc.removeEventListener("keydown", onKeyDown, true)
}

const TriggerKeys = behavior("MenuTriggerKeys", {}, ({ node }) => blockTriggerArrowUp(node as HTMLElement))

/**
 * What Radix's modal menu content does for as long as it is mounted, which for
 * the dropdown is from the open until its exit has finished:
 * two focus guards at the ends of `body` (`useFocusGuards`), `aria-hidden` on
 * everything outside the content (`hideOthers` of the `aria-hidden` package,
 * with its `data-aria-hidden` marker and per-node counters), and the scroll
 * lock of `react-remove-scroll` (`data-scroll-locked` on `body`, its style
 * sheet, and cancelled wheel and touch scrolls). Sits on the wrapper that
 * holds the content, which exists only while the content is mounted; the
 * trigger, its sibling, is hidden like the rest.
 */
const lockCounts = { guards: 0, scroll: 0 }
const hiddenCounts = new WeakMap<Element, number>()
const hiddenWasSet = new WeakMap<Element, boolean>()
let lockStyle: HTMLStyleElement | null = null

const scrollLockCss = (gap: { left: number; top: number; right: number; gap: number }) => `
  .with-scroll-bars-hidden {
   overflow: hidden !important;
   padding-right: ${gap.gap}px !important;
  }
  body[data-scroll-locked] {
    overflow: hidden !important;
    overscroll-behavior: contain;
    position: relative !important;
    padding-left: ${gap.left}px;
    padding-top: ${gap.top}px;
    padding-right: ${gap.right}px;
    margin-left:0;
    margin-top:0;
    margin-right: ${gap.gap}px !important;
    
  }
  
  .right-scroll-bar-position {
    right: ${gap.gap}px !important;
  }
  
  .width-before-scroll-bar {
    margin-right: ${gap.gap}px !important;
  }
  
  .right-scroll-bar-position .right-scroll-bar-position {
    right: 0 !important;
  }
  
  .width-before-scroll-bar .width-before-scroll-bar {
    margin-right: 0 !important;
  }
  
  body[data-scroll-locked] {
    --removed-body-scroll-bar-size: ${gap.gap}px;
  }
`

const guardStyle = "outline: none; opacity: 0; position: fixed; pointer-events: none;"

const modalHost = (node: HTMLElement): (() => void) => {
    const doc = node.ownerDocument
    const body = doc.body

    // Focus guards.
    const guards: Array<HTMLElement> = []
    const edge = (where: InsertPosition, index: number) => {
      const existing = body.querySelectorAll<HTMLElement>("[data-radix-focus-guard]")[index] ?? null
      const guard = existing ?? doc.createElement("span")
      guard.setAttribute("data-radix-focus-guard", "")
      guard.tabIndex = 0
      guard.style.cssText = guardStyle
      if (existing === null) body.insertAdjacentElement(where, guard)
      return guard
    }
    if (lockCounts.guards++ === 0) {
      guards.push(edge("afterbegin", 0), edge("beforeend", 1))
    }

    // hideOthers(node): siblings along the way up to `body`, then the trigger.
    const keepers = new Set<Element>()
    for (let el: Element | null = node; el !== null; el = el.parentElement) keepers.add(el)
    const marked: Array<Element> = []
    const mark = (el: Element) => {
      const attr = el.getAttribute("aria-hidden")
      const already = attr !== null && attr !== "false"
      const count = (hiddenCounts.get(el) ?? 0) + 1
      hiddenCounts.set(el, count)
      marked.push(el)
      if (count === 1 && already) hiddenWasSet.set(el, true)
      el.setAttribute("data-aria-hidden", "true")
      if (!already) el.setAttribute("aria-hidden", "true")
    }
    const deep = (parent: Element) => {
      for (const child of Array.from(parent.children)) {
        if (child.tagName === "SCRIPT" || child.matches("[aria-live]")) continue
        if (keepers.has(child)) {
          if (child !== node) deep(child)
        } else mark(child)
      }
    }
    deep(body)

    // The scroll lock.
    const lock = () => {
      const count = parseInt(body.getAttribute("data-scroll-locked") || "0", 10) || 0
      body.setAttribute("data-scroll-locked", String(count + 1))
      if (lockCounts.scroll++ === 0) {
        const cs = getComputedStyle(body)
        const parse = (x: string) => parseInt(x || "", 10) || 0
        const left = parse(cs.marginLeft)
        const top = parse(cs.marginTop)
        const right = parse(cs.marginRight)
        const width = Math.max(0, window.innerWidth - doc.documentElement.clientWidth + right - left)
        lockStyle = doc.createElement("style")
        lockStyle.textContent = scrollLockCss({ left, top, right, gap: width })
        doc.head.appendChild(lockStyle)
      }
    }
    lock()
    const cancel = (event: Event) => {
      if (event.cancelable) event.preventDefault()
    }
    doc.addEventListener("wheel", cancel, { passive: false })
    doc.addEventListener("touchmove", cancel, { passive: false })

    return () => {
      doc.removeEventListener("wheel", cancel)
      doc.removeEventListener("touchmove", cancel)
      const count = (parseInt(body.getAttribute("data-scroll-locked") || "0", 10) || 0) - 1
      if (count <= 0) body.removeAttribute("data-scroll-locked")
      else body.setAttribute("data-scroll-locked", String(count))
      if (--lockCounts.scroll === 0) {
        lockStyle?.remove()
        lockStyle = null
      }
      for (const el of marked) {
        const left = (hiddenCounts.get(el) ?? 1) - 1
        hiddenCounts.set(el, left)
        if (left === 0) {
          if (hiddenWasSet.get(el) !== true) el.removeAttribute("aria-hidden")
          hiddenWasSet.delete(el)
          el.removeAttribute("data-aria-hidden")
        }
      }
      if (--lockCounts.guards === 0) {
        for (const guard of body.querySelectorAll("[data-radix-focus-guard]")) guard.remove()
      }
    }
}

/**
 * Radix leaves disabled items out of arrow, Home and End navigation; the kit
 * stops on them. When a navigation key lands focus on a disabled item and an
 * enabled one lies further in that direction, the same key is sent again
 * from there; when none does, focus goes back to the item it came from (Radix
 * stays put at the end of a menu that does not loop). Sits on a wrapper
 * around the top menu and its submenus.
 */
const skipDisabled = (node: HTMLElement): (() => void) => {
    const items = "[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio]"
    const disabled = (el: Element) => el.hasAttribute("data-disabled") || el.getAttribute("aria-disabled") === "true"
    let key = ""
    let at = 0
    const onKeyDown = (event: KeyboardEvent) => {
      key = event.key
      at = performance.now()
    }
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement) || !target.matches(items) || !disabled(target)) return
      if (performance.now() - at > 400) return
      const forward = key === "ArrowDown" || key === "Home"
      if (!forward && key !== "ArrowUp" && key !== "End") return
      const menu = target.closest("[role=menu]")
      if (menu === null) return
      const all = [...menu.querySelectorAll<HTMLElement>(items)].filter((el) => el.closest("[role=menu]") === menu)
      const index = all.indexOf(target)
      const beyond = forward ? all.slice(index + 1) : all.slice(0, index)
      if (!beyond.some((el) => !disabled(el))) {
        // Radix never focuses a disabled item: with no enabled one further on
        // (and no loop), the key leaves focus where it was.
        const previous = event.relatedTarget
        if (
          previous instanceof HTMLElement && previous.matches(items) && !disabled(previous) &&
          previous.closest("[role=menu]") === menu
        ) previous.focus()
        return
      }
      target.dispatchEvent(
        new KeyboardEvent("keydown", { key: forward ? "ArrowDown" : "ArrowUp", bubbles: true, cancelable: true })
      )
    }
    node.addEventListener("keydown", onKeyDown, true)
    node.addEventListener("focusin", onFocusIn)
    return () => {
      node.removeEventListener("keydown", onKeyDown, true)
      node.removeEventListener("focusin", onFocusIn)
    }
}

const SkipDisabled = behavior("MenuSkipDisabled", {}, ({ node }) => skipDisabled(node as HTMLElement))

/** The modal dropdown's content wrapper: the modal effects and the disabled-item skip. */
const ModalSkipDisabled = behavior("MenuModalHost", {}, ({ node }) => {
  const release = modalHost(node as HTMLElement)
  const stop = skipDisabled(node as HTMLElement)
  return () => {
    stop()
    release()
  }
})

// -----------------------------------------------------------------------------
// Rendering
// -----------------------------------------------------------------------------

export interface MenuTheme {
  /** The Radix package name, for `--radix-<name>-content-*`. */
  readonly name: string
  readonly content: string
  readonly subContent: string
  readonly item: string
  readonly checkbox: string
  readonly radio: string
  readonly label: string
  readonly separator: string
  readonly subTrigger: string
  readonly check: (h: Html.H<any>) => unknown
  readonly radioDot: (h: Html.H<any>) => unknown
  readonly chevron: (h: Html.H<any>) => unknown
  /** The dropdown's content: a spring inside the popup. */
  readonly spring?: boolean | undefined
  /** `sideOffset` of the content when the options leave it out. */
  readonly sideOffset?: number | undefined
  readonly align?: "start" | "center" | "end" | undefined
  readonly alignOffset?: number | undefined
}

const reset = "margin:0;padding:0;border:0;background:transparent;overflow:visible;color:inherit"
const backdropBox = `${reset};position:fixed;inset:0;width:auto;height:auto`

export interface MenuContentOptions extends ClassOption {
  readonly side?: "top" | "right" | "bottom" | "left" | "inline-start" | "inline-end" | undefined
  readonly align?: "start" | "center" | "end" | undefined
  readonly sideOffset?: number | undefined
  readonly alignOffset?: number | undefined
  readonly collisionPadding?: number | undefined
}

export interface MenuRenderOptions<M> {
  readonly key?: string | undefined
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly modal?: boolean | undefined
  readonly disabled?: boolean | undefined
  readonly content?: MenuContentOptions | undefined
  readonly nodes: ReadonlyArray<MenuNode>
  /** `"trigger"` (a button), `"context"` (an area that opens at the pointer). */
  readonly trigger: unknown
  readonly triggerKind: "button" | "context"
  readonly theme: MenuTheme
}

type Handlers<M> = Map<string, (checked?: boolean) => M | undefined>

const collect = <M>(nodes: ReadonlyArray<MenuNode>, handlers: Handlers<M>): void => {
  for (const node of nodes) {
    switch (node.kind) {
      case "item":
        if (node.onSelect !== undefined) {
          const onSelect = node.onSelect as () => M | undefined
          handlers.set(node.value, () => onSelect())
        }
        break
      case "checkbox":
        if (node.onCheckedChange !== undefined) {
          const handle = node.onCheckedChange as (checked: boolean) => M | undefined
          handlers.set(node.value, (checked) => handle(checked === true))
        }
        break
      case "radioGroup":
        for (const radio of node.nodes) {
          if (node.onValueChange !== undefined) {
            const handle = node.onValueChange as (value: string) => M | undefined
            handlers.set(radio.value, () => handle(radio.value))
          }
        }
        break
      case "group":
        collect(node.nodes, handlers)
        break
      case "sub":
        collect(node.nodes, handlers)
        break
    }
  }
}

/**
 * Draws one menu: its trigger and its content, with a nested menu for each
 * `sub`. Returns the element holding both (Radix's root draws none, so it is
 * `display: contents`).
 */
export const renderMenu = <M>(h: Html.H<M>, options: MenuRenderOptions<M>) => {
  const handlers: Handlers<M> = new Map()
  collect(options.nodes, handlers)
  const uid = h.id("menu", options.key ?? "")
  const theme = options.theme
  const position = options.content ?? {}
  const sideOffset = position.sideOffset ?? theme.sideOffset ?? 0
  const state = (config: {
    readonly key: string | undefined
    readonly nodes: ReadonlyArray<MenuNode>
    readonly props: Record<string, unknown>
    readonly onOpenChange: ((open: boolean) => M | undefined) | undefined
    readonly view: (parts: any) => unknown
  }) =>
    (MenuState as any)(h, {
      ...(config.key === undefined ? {} : { key: config.key }),
      props: { ...config.props, items: itemsOf(config.nodes) },
      onEmit: {
        OpenChanged: ({ open }: { open: boolean }) => config.onOpenChange?.(open),
        Picked: ({ value, checked }: { value: string; checked?: boolean }) => handlers.get(value)?.(checked)
      },
      view: config.view
    })

  const content = (parts: any, nodes: ReadonlyArray<MenuNode>, content: MenuContentOptions, nested: boolean) => {
    const popupClass = nested ? theme.subContent : theme.content
    const children = renderNodes(h, parts, nodes, theme, state)
    // Closed, nothing renders: Radix unmounts the content (the dropdown's
    // exit keeps it until the spring has finished).
    if (!parts.mounted) return undefined
    const open: boolean = parts.open
    let popup = stateAttrs(parts.popup(h.div.attr("class", cn(popupClass, content.className))), open)
      .attr("style", `outline:none;${radixVars(theme.name, parts.side, parts.align)}`)
      .attr("inert", undefined)
    popup = popup.children(
      ...(theme.spring === true && !nested
        ? [
          parts
            .motion(
              h.div.attr("style", "transform-origin: var(--radix-" + theme.name + "-content-transform-origin);opacity:0;transform:scale(0.95)"),
              { open }
            )
            .children(...(children as any))
        ]
        : (children as any))
    )
    const wrapper = nested
      ? h.div.attr("class", "contents")
      : h.div.attr("class", "contents").onMount(
        theme.spring === true && options.modal !== false ? ModalSkipDisabled({}) : SkipDisabled({})
      )
    return wrapper
      .children(
        nested || options.modal === false ? null : parts.backdrop(h.div.attr("style", backdropBox)),
        parts.positioner(h.div.attr("style", `${reset};${positionerBox}`)).children(popup)
      )
  }

  return state({
    key: options.key,
    nodes: options.nodes,
    props: {
      ...popperDefaults,
      sideOffset: theme.sideOffset ?? 0,
      ...(theme.align === undefined ? {} : { align: theme.align }),
      ...(theme.alignOffset === undefined ? {} : { alignOffset: theme.alignOffset }),
      ...(options.content?.side === undefined ? {} : { side: options.content.side }),
      ...(options.content?.align === undefined ? {} : { align: options.content.align }),
      ...(options.content?.sideOffset === undefined ? {} : { sideOffset: options.content.sideOffset }),
      ...(options.content?.alignOffset === undefined ? {} : { alignOffset: options.content.alignOffset }),
      ...(options.content?.collisionPadding === undefined ? {} : { collisionPadding: options.content.collisionPadding }),
      ...(options.open === undefined ? {} : { open: options.open }),
      ...(options.defaultOpen === undefined ? {} : { defaultOpen: options.defaultOpen }),
      ...(options.modal === undefined ? {} : { modal: options.modal }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
      // Radix's menus stay put while the pointer rests: none opens on hover.
      loopFocus: false,
      exitMotion: theme.spring === true
    },
    onOpenChange: options.onOpenChange,
    view: (parts: any) => {
      const trigger = options.triggerKind === "context"
        ? parts.contextTrigger(options.trigger as any)
        : parts.trigger({ element: options.trigger as any })
      let wrapper: any = h.div.attr("class", "contents")
      if (options.triggerKind !== "context") wrapper = wrapper.onMount(TriggerKeys({}))
      return wrapper
        .children(
          stateAttrs((trigger as any).attr("data-menu-uid", uid), parts.open),
          content(parts, options.nodes, position, false)
        )
    }
  })
}

const renderNodes = <M>(
  h: Html.H<M>,
  parts: any,
  nodes: ReadonlyArray<MenuNode>,
  theme: MenuTheme,
  state: (config: any) => any
): ReadonlyArray<unknown> =>
  nodes.flatMap((node, index): ReadonlyArray<unknown> => {
    switch (node.kind) {
      case "item":
        return [
          parts
            .item({
              element: h.div.attr("class", cn(theme.item, node.inset && "pl-8", node.className)),
              value: node.value
            })
            .children(...(node.children as any))
        ]
      case "checkbox":
        return [
          parts
            .checkboxItem({
              element: h.div.attr("class", cn(theme.checkbox, node.className)),
              value: node.value,
              closeOnClick: true
            })
            .children(
              h.span
                .attr("class", "absolute left-2 flex h-3.5 w-3.5 items-center justify-center")
                .children(
                  parts.checkboxItemIndicator({ element: h.span, value: node.value })?.children(theme.check(h) as any) ?? ""
                ),
              ...(node.children as any)
            )
        ]
      case "radioGroup":
        return [
          parts.radioGroup(h.div).children(
            ...node.nodes.map((radio) =>
              parts
                .radioItem({
                  element: h.div.attr("class", cn(theme.radio, radio.className)),
                  value: radio.value,
                  closeOnClick: true
                })
                .children(
                  h.span
                    .attr("class", "absolute left-2 flex h-3.5 w-3.5 items-center justify-center")
                    .children(
                      parts.radioItemIndicator({ element: h.span, value: radio.value })?.children(theme.radioDot(h) as any) ?? ""
                    ),
                  ...(radio.children as any)
                )
            )
          )
        ]
      case "label":
        return [
          h.div
            .attr("class", cn(theme.label, node.inset && "pl-8", node.className))
            .children(...(node.children as any))
        ]
      case "separator":
        return [parts.separator(h.div.attr("class", cn(theme.separator, node.className)))]
      case "group":
        return [
          parts
            .group({ element: h.div, group: `group-${index}` })
            .children(...(renderNodes(h, parts, node.nodes, theme, state) as any))
        ]
      case "sub":
        return [
          state({
            key: `sub-${node.value}`,
            nodes: node.nodes,
            props: {
              ...popperDefaults,
              parentItem: node.value
            },
            onOpenChange: undefined,
            view: (subParts: any) =>
              h.div
                .attr("class", "contents")
                .children(
                  stateAttrs(
                    parts.item({
                      element: subParts.submenuTrigger(
                        h.div.attr("class", cn(theme.subTrigger, node.inset && "pl-8", node.triggerClassName))
                      ),
                      value: node.value
                    }),
                    subParts.open
                  ).children(...(node.trigger as any), theme.chevron(h) as any),
                  subParts.mounted
                    ? h.div
                      .attr("class", "contents")
                      .children(
                        subParts
                          .positioner(h.div.attr("style", `${reset};${positionerBox}`))
                          .children(
                            stateAttrs(
                              subParts.popup(h.div.attr("class", cn(theme.subContent, node.contentClassName))),
                              subParts.open
                            )
                              .attr("style", `outline:none;${radixVars(theme.name, subParts.side, subParts.align)}`)
                              .attr("inert", undefined)
                              .children(...(renderNodes(h, subParts, node.nodes, theme, state) as any))
                          )
                      )
                    : null
                )
          })
        ]
    }
  })
