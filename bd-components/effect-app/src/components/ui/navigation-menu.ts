import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { ChevronDown, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { behavior } from "./_menu-behavior"

// NavigationMenu: Radix's navigation menu as this system's
// `navigation-menu.tsx` draws it, with the viewport. The kit's popup is a
// shared top-layer popup; Radix's is a viewport inside the root that is sized
// from the open content, so the state, the timers and the keys are Radix's,
// written here: a 200 ms delay before the first panel opens, panels that
// switch at once while one is open (the delay returns 300 ms after the last
// closes), a 150 ms close delay, `data-motion` from the side the panel comes
// from, and the viewport's `--radix-navigation-menu-viewport-*` size.

const Message = UiSchema.TaggedEnum({
  SetValue: { value: Schema.String },
  Synced: { value: Schema.String },
  ContentExited: { value: Schema.String },
  ViewportExited: {},
  IndicatorExited: {},
  Sized: { width: Schema.Number, height: Schema.Number }
})

const Events = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String }
})

type Motion = "from-start" | "from-end" | "to-start" | "to-end" | null

// -----------------------------------------------------------------------------
// Behaviors
// -----------------------------------------------------------------------------

const tabbables = (container: Element): ReadonlyArray<HTMLElement> => {
  const nodes: Array<HTMLElement> = []
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => {
      const el = node as HTMLElement & { disabled?: boolean; type?: string }
      const hiddenInput = el.tagName === "INPUT" && el.type === "hidden"
      if (el.disabled || el.hidden || hiddenInput) return NodeFilter.FILTER_SKIP
      return el.tabIndex >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
    }
  })
  while (walker.nextNode()) nodes.push(walker.currentNode as HTMLElement)
  return nodes
}

const focusFirst = (candidates: ReadonlyArray<HTMLElement>): boolean => {
  const previous = document.activeElement
  return candidates.some((candidate) => {
    if (candidate === previous) return true
    candidate.focus()
    return document.activeElement !== previous
  })
}

const closest = (target: EventTarget | null, selector: string): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>(selector) : null

/**
 * Presence: after `present` turns false, `done` runs once the CSS animations
 * on the node have finished (at once when it has none).
 */
const afterExit = (node: HTMLElement, done: () => void): void => {
  let retried = false
  const check = () => {
    const animations = node.getAnimations().filter((animation) => animation instanceof CSSAnimation)
    if (animations.length === 0) {
      if (!retried) {
        retried = true
        requestAnimationFrame(check)
        return
      }
      done()
      return
    }
    // Radix's Presence waits for the `animationend` event of the node.
    let pending = animations.length
    const onEnd = (event: AnimationEvent) => {
      if (event.target !== node) return
      if (--pending > 0) return
      node.removeEventListener("animationend", onEnd)
      node.removeEventListener("animationcancel", onEnd)
      done()
    }
    node.addEventListener("animationend", onEnd)
    node.addEventListener("animationcancel", onEnd)
  }
  queueMicrotask(check)
}

const ROOT_CONTENT_DISMISS = "navigationMenu.rootContentDismiss"
const ARROW_KEYS = ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"]

/** Radix's `removeFromTabOrder`: the attribute values it writes, `""` included. */
const removeFromTabOrder = (candidates: ReadonlyArray<HTMLElement>): (() => void) => {
  candidates.forEach((candidate) => {
    candidate.dataset.tabindex = candidate.getAttribute("tabindex") || ""
    candidate.setAttribute("tabindex", "-1")
  })
  return () => {
    candidates.forEach((candidate) => {
      candidate.setAttribute("tabindex", candidate.dataset.tabindex ?? "")
    })
  }
}

/**
 * A menu's timers, pointer, keys and dismissal, as `NavigationMenu` (root) or
 * `NavigationMenuSub` (`isRoot: false`), the triggers, the links and the
 * content layers do them in Radix. One instance handles what belongs to its
 * own menu: a sub menu sits inside a panel of the root, so every handler first
 * checks the element's closest `[data-nm-menu]`.
 */
const NavRoot = behavior(
  "NavigationMenuRoot",
  {
    value: Schema.String,
    delay: Schema.Number,
    skipDelay: Schema.Number,
    isRoot: Schema.Boolean,
    controlled: Schema.Boolean,
    vertical: Schema.Boolean,
    rtl: Schema.Boolean,
    manual: Schema.Boolean,
    disableToggle: Schema.Boolean
  },
  ({ args, node, send }) => {
    let a = args
    let current = args.value
    let openTimer = 0
    let closeTimer = 0
    let skipTimer = 0
    let isOpenDelayed = true
    const moved = new WeakSet<Element>()
    const clickClosed = new WeakSet<Element>()
    const escapeClosed = new Set<string>()
    // Per content: `isFocusInsideReactTreeRef` of its DismissableLayer, and the
    // item's `restoreContentTabOrderRef`.
    const inside = new WeakMap<Element, boolean>()
    const restores = new Map<string, () => void>()

    const own = <T extends Element>(el: T | null): el is T => el !== null && el.closest("[data-nm-menu]") === node
    const mine = (el: Element | null): boolean => own(el)
    const query = (selector: string): ReadonlyArray<HTMLElement> =>
      [...node.querySelectorAll<HTMLElement>(selector)].filter(own)
    const contentOf = (value: string) => query("[data-nm-content]").find((el) => el.dataset.nmContent === value) ?? null
    const triggerOf = (value: string) => query("[data-nm-trigger]").find((el) => el.dataset.nmTrigger === value) ?? null
    const proxyOf = (value: string) => query("[data-nm-proxy]").find((el) => el.dataset.nmProxy === value) ?? null
    const rootNav = () => node.closest<HTMLElement>("[data-nm-root]")

    const setValue = (value: string) => {
      if (value === current) return
      if (!a.controlled) current = value
      if (a.isRoot) {
        window.clearTimeout(skipTimer)
        if (value !== "") {
          if (a.skipDelay > 0) isOpenDelayed = false
        } else {
          skipTimer = window.setTimeout(() => {
            isOpenDelayed = true
          }, a.skipDelay)
        }
      }
      send({ _tag: "SetValue", value })
    }
    const startCloseTimer = () => {
      window.clearTimeout(closeTimer)
      closeTimer = window.setTimeout(() => setValue(""), 150)
    }
    const handleOpen = (value: string) => {
      window.clearTimeout(closeTimer)
      setValue(value)
    }
    const handleDelayedOpen = (value: string) => {
      if (current === value) window.clearTimeout(closeTimer)
      else {
        openTimer = window.setTimeout(() => {
          window.clearTimeout(closeTimer)
          setValue(value)
        }, a.delay)
      }
    }
    const triggerEnter = (value: string) => {
      if (a.manual) return
      if (!a.isRoot) {
        setValue(value)
        return
      }
      window.clearTimeout(openTimer)
      if (isOpenDelayed) handleDelayedOpen(value)
      else handleOpen(value)
    }
    const triggerLeave = () => {
      if (a.manual || !a.isRoot) return
      window.clearTimeout(openTimer)
      startCloseTimer()
    }
    const contentEnter = () => {
      if (!a.manual && a.isRoot) window.clearTimeout(closeTimer)
    }
    const contentLeave = () => {
      if (!a.manual && a.isRoot) startCloseTimer()
    }

    // handleContentEntry / handleContentExit of the item.
    const enter = (value: string, side: "start" | "end") => {
      const content = contentOf(value)
      if (content === null) return
      restores.get(value)?.()
      const candidates = tabbables(content)
      if (candidates.length > 0) focusFirst(side === "start" ? candidates : [...candidates].reverse())
    }
    const exitTabs = (value: string) => {
      const content = contentOf(value)
      if (content === null) return
      const candidates = tabbables(content)
      if (candidates.length > 0) restores.set(value, removeFromTabOrder(candidates))
    }
    const dismissEvent = (target: Element) =>
      target.dispatchEvent(new CustomEvent(ROOT_CONTENT_DISMISS, { bubbles: true, cancelable: true }))
    const mouse = (event: PointerEvent) => event.pointerType === "mouse"

    const onPointerOver = (event: PointerEvent) => {
      const trigger = closest(event.target, "[data-nm-trigger]")
      if (own(trigger) && !trigger.contains(event.relatedTarget as Node | null)) {
        clickClosed.delete(trigger)
        escapeClosed.delete(trigger.dataset.nmTrigger ?? "")
      }
      const viewport = closest(event.target, "[data-nm-viewport]")
      if (own(viewport) && !viewport.contains(event.relatedTarget as Node | null)) contentEnter()
    }
    const onPointerMove = (event: PointerEvent) => {
      if (!mouse(event)) return
      const trigger = closest(event.target, "[data-nm-trigger]")
      if (!own(trigger)) return
      const value = trigger.dataset.nmTrigger ?? ""
      if (clickClosed.has(trigger) || escapeClosed.has(value) || moved.has(trigger)) return
      triggerEnter(value)
      moved.add(trigger)
    }
    const onPointerOut = (event: PointerEvent) => {
      if (!mouse(event)) return
      const trigger = closest(event.target, "[data-nm-trigger]")
      if (own(trigger) && !trigger.contains(event.relatedTarget as Node | null)) {
        triggerLeave()
        moved.delete(trigger)
      }
      const viewport = closest(event.target, "[data-nm-viewport]")
      if (own(viewport) && !viewport.contains(event.relatedTarget as Node | null)) contentLeave()
    }
    const onClick = (event: MouseEvent) => {
      const trigger = closest(event.target, "[data-nm-trigger]")
      if (own(trigger)) {
        const value = trigger.dataset.nmTrigger ?? ""
        const open = current === value
        if (a.isRoot) setValue(open ? "" : value)
        else setValue(a.disableToggle || !open ? value : "")
        clickClosed[open ? "add" : "delete"](trigger)
        return
      }
      const link = closest(event.target, "[data-nm-link]")
      if (own(link) && !event.metaKey && event.target instanceof Element) dismissEvent(event.target)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      const trigger = closest(target, "[data-nm-trigger]")
      if (own(trigger) && trigger === target) {
        const value = trigger.dataset.nmTrigger ?? ""
        const entryKey = a.vertical ? (a.rtl ? "ArrowLeft" : "ArrowRight") : "ArrowDown"
        if (current === value && event.key === entryKey) {
          enter(value, "start")
          event.preventDefault()
          return
        }
      }
      const item = closest(target, "[data-radix-collection-item]")
      if (item !== null && item === target) {
        const group = item.closest<HTMLElement>("[data-nm-group]")
        if (own(group) && ["Home", "End", ...ARROW_KEYS].includes(event.key)) {
          let candidates = [...group.querySelectorAll<HTMLElement>("[data-radix-collection-item]")].filter(
            (el) => el.closest("[data-nm-group]") === group
          )
          const prevItemKey = a.rtl ? "ArrowRight" : "ArrowLeft"
          if ([prevItemKey, "ArrowUp", "End"].includes(event.key)) candidates.reverse()
          if (ARROW_KEYS.includes(event.key)) candidates = candidates.slice(candidates.indexOf(item) + 1)
          window.setTimeout(() => focusFirst(candidates))
          event.preventDefault()
        }
      }
      // The layer's own key handler, for each layer of this menu around the target.
      for (let content = closest(target, "[data-nm-content]"); content !== null; content = content.parentElement?.closest<HTMLElement>("[data-nm-content]") ?? null) {
        if (!own(content) || event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) continue
        const candidates = tabbables(content)
        const index = candidates.indexOf(document.activeElement as HTMLElement)
        const next = event.shiftKey ? candidates.slice(0, index).reverse() : candidates.slice(index + 1)
        if (focusFirst(next)) event.preventDefault()
        else proxyOf(content.dataset.nmContent ?? "")?.focus()
      }
    }
    const onFocusIn = (event: FocusEvent) => {
      const proxy = closest(event.target, "[data-nm-proxy]")
      if (!own(proxy)) return
      const value = proxy.dataset.nmProxy ?? ""
      const previous = event.relatedTarget as Node | null
      const wasTrigger = previous !== null && previous === triggerOf(value)
      const fromContent = previous !== null && (contentOf(value)?.contains(previous) ?? false)
      if (wasTrigger || !fromContent) enter(value, wasTrigger ? "start" : "end")
    }

    // Each content is a DismissableLayer: its listeners are on the document.
    const layers = () => query("[data-nm-content]")
    const onRootDismiss = (event: Event) => {
      let content = closest(event.target, "[data-nm-content]")
      while (content !== null && !mine(content)) content = content.parentElement?.closest<HTMLElement>("[data-nm-content]") ?? null
      if (content === null) return
      const value = content.dataset.nmContent ?? ""
      setValue("")
      exitTabs(value)
      if (content.contains(document.activeElement)) triggerOf(value)?.focus()
    }
    const onDocKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      const open = [...document.querySelectorAll<HTMLElement>("[data-nm-content][data-state=open]")]
      const highest = open[open.length - 1]
      if (highest === undefined || !own(highest)) return
      escapeClosed.add(highest.dataset.nmContent ?? "")
      event.preventDefault()
      dismissEvent(highest)
    }
    const onDocPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      for (const layer of layers()) {
        if (layer.contains(target)) continue
        if (!a.isRoot) continue
        if (closest(target, "[data-nm-trigger]") !== null && own(closest(target, "[data-nm-trigger]"))) continue
        if (own(closest(target, "[data-nm-viewport]"))) continue
        dismissEvent(layer)
      }
    }
    const onDocFocusInCapture = (event: FocusEvent) => {
      for (const layer of layers()) if (layer.contains(event.target as Node | null)) inside.set(layer, true)
    }
    const onDocFocusOutCapture = (event: FocusEvent) => {
      for (const layer of layers()) if (layer.contains(event.target as Node | null)) inside.set(layer, false)
    }
    const onDocFocusIn = (event: FocusEvent) => {
      const target = event.target as Node | null
      const related = event.relatedTarget as Node | null
      const nav = rootNav()
      for (const layer of layers()) {
        if (inside.get(layer) === true) continue
        exitTabs(layer.dataset.nmContent ?? "")
        const movedIntoMenu = nav?.contains(target) ?? false
        const cameFromMenu = related !== null && (nav?.contains(related) ?? false)
        if (!(movedIntoMenu || !cameFromMenu)) dismissEvent(layer)
      }
    }

    node.addEventListener("pointerover", onPointerOver)
    node.addEventListener("pointermove", onPointerMove)
    node.addEventListener("pointerout", onPointerOut)
    node.addEventListener("click", onClick)
    node.addEventListener("keydown", onKeyDown)
    node.addEventListener("focusin", onFocusIn)
    if (a.isRoot) node.addEventListener(ROOT_CONTENT_DISMISS, onRootDismiss)
    const doc = node.ownerDocument
    doc.addEventListener("keydown", onDocKeyDown, true)
    doc.addEventListener("pointerdown", onDocPointerDown, true)
    doc.addEventListener("focusin", onDocFocusInCapture, true)
    doc.addEventListener("focusout", onDocFocusOutCapture, true)
    doc.addEventListener("focusin", onDocFocusIn)

    const cleanup = () => {
      window.clearTimeout(openTimer)
      window.clearTimeout(closeTimer)
      window.clearTimeout(skipTimer)
      node.removeEventListener("pointerover", onPointerOver)
      node.removeEventListener("pointermove", onPointerMove)
      node.removeEventListener("pointerout", onPointerOut)
      node.removeEventListener("click", onClick)
      node.removeEventListener("keydown", onKeyDown)
      node.removeEventListener("focusin", onFocusIn)
      node.removeEventListener(ROOT_CONTENT_DISMISS, onRootDismiss)
      doc.removeEventListener("keydown", onDocKeyDown, true)
      doc.removeEventListener("pointerdown", onDocPointerDown, true)
      doc.removeEventListener("focusin", onDocFocusInCapture, true)
      doc.removeEventListener("focusout", onDocFocusOutCapture, true)
      doc.removeEventListener("focusin", onDocFocusIn)
    }
    cleanup.update = (next: typeof args) => {
      a = next
      if (next.value !== current) {
        current = next.value
        // A controlled value that moved: the state follows it.
        if (next.controlled) send({ _tag: "Synced", value: next.value })
      }
    }
    return cleanup
  },
  { restart: "update" }
)

/**
 * The viewport: sizes itself from the open content (`Sized`, after a frame, as
 * Radix's resize observer does) and reports `ViewportExited` once its own exit
 * animation is over.
 */
const NavViewport = behavior(
  "NavigationMenuViewport",
  { present: Schema.Boolean, active: Schema.String },
  ({ args, node, send }) => {
    let present = args.present
    let generation = 0
    let observed: HTMLElement | null = null
    let observer: ResizeObserver | undefined
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (observed !== null) send({ _tag: "Sized", width: observed.offsetWidth, height: observed.offsetHeight })
      })
    }
    const observe = (active: string, retry = true) => {
      const element = node.querySelector<HTMLElement>(`[data-nm-content="${CSS.escape(active)}"]`)
      if (element === null) {
        if (retry) requestAnimationFrame(() => observe(active, false))
        return
      }
      if (element === observed) return
      observer?.disconnect()
      observed = element
      observer = new ResizeObserver(measure)
      observer.observe(element)
    }
    observe(args.active)
    const cleanup = () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
    }
    cleanup.update = (next: typeof args) => {
      observe(next.active)
      if (present && !next.present) {
        present = false
        const id = ++generation
        afterExit(node, () => {
          if (id === generation && !present) send({ _tag: "ViewportExited" })
        })
      } else if (!present && next.present) {
        present = true
        generation++
      }
    }
    return cleanup
  },
  { restart: "update" }
)

/** A panel: reports `ContentExited` once its exit animation is over. */
const NavContent = behavior(
  "NavigationMenuContent",
  { present: Schema.Boolean, id: Schema.String },
  ({ args, node, send }) => {
    let present = args.present
    let generation = 0
    const cleanup = () => undefined
    cleanup.update = (next: typeof args) => {
      if (present && !next.present) {
        present = false
        const id = ++generation
        afterExit(node, () => {
          if (id === generation && !present) send({ _tag: "ContentExited", value: next.id })
        })
      } else if (!present && next.present) {
        present = true
        generation++
      }
    }
    return cleanup
  },
  { restart: "update" }
)

/**
 * The indicator: placed under the trigger of the open item (its width and
 * `translateX`), kept in step by resize observers; reports `IndicatorExited`
 * after its exit animation.
 */
const NavIndicator = behavior(
  "NavigationMenuIndicator",
  { present: Schema.Boolean, value: Schema.String, vertical: Schema.Boolean },
  ({ args, node, send }) => {
    let present = args.present
    let generation = 0
    let value = args.value
    let vertical = args.vertical
    let trigger: HTMLElement | null = null
    const track = node.parentElement
    const root = node.closest<HTMLElement>("[data-nm-menu]")
    const place = () => {
      if (trigger === null) return
      if (vertical) {
        const size = trigger.offsetHeight
        const offset = trigger.offsetTop
        node.style.top = "0px"
        node.style.height = `${size}px`
        node.style.transform = `translateY(${offset}px)`
        node.style.setProperty("--radix-navigation-menu-indicator-translate-y", `${offset}px`)
        return
      }
      const size = trigger.offsetWidth
      const offset = trigger.offsetLeft
      node.style.left = "0px"
      node.style.width = `${size}px`
      node.style.transform = `translateX(${offset}px)`
      node.style.setProperty("--radix-navigation-menu-indicator-translate-x", `${offset}px`)
    }
    const observer = new ResizeObserver(place)
    const watch = () => {
      const found =
        [...(root?.querySelectorAll<HTMLElement>(`[data-nm-trigger="${CSS.escape(value)}"]`) ?? [])].find(
          (el) => el.closest("[data-nm-menu]") === root
        ) ?? null
      if (found !== null && found !== trigger) {
        if (trigger !== null) observer.unobserve(trigger)
        trigger = found
        observer.observe(trigger)
      }
      place()
    }
    if (track !== null) observer.observe(track)
    watch()
    const cleanup = () => observer.disconnect()
    cleanup.update = (next: typeof args) => {
      value = next.value
      vertical = next.vertical
      if (value !== "") watch()
      if (present && !next.present) {
        present = false
        const id = ++generation
        afterExit(node, () => {
          if (id === generation && !present) send({ _tag: "IndicatorExited" })
        })
      } else if (!present && next.present) {
        present = true
        generation++
      }
    }
    return cleanup
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// The state
// -----------------------------------------------------------------------------

const MotionEntry = Schema.Struct({ id: Schema.String, motion: Schema.NullOr(Schema.String) })

const motionOf = (
  values: ReadonlyArray<string>,
  value: string,
  previous: string,
  id: string,
  last: Motion
): Motion => {
  const index = values.indexOf(value)
  const prevIndex = values.indexOf(previous)
  const isSelected = id === value
  const wasSelected = prevIndex === values.indexOf(id)
  if (!isSelected && !wasSelected) return last
  if (index !== prevIndex) {
    if (isSelected && prevIndex !== -1) return index > prevIndex ? "from-end" : "from-start"
    if (wasSelected && index !== -1) return index > prevIndex ? "to-start" : "to-end"
  }
  return null
}

interface StateModel {
  readonly value: string
  readonly previous: string
  readonly viewportMounted: boolean
  readonly indicatorMounted: boolean
  readonly exiting: ReadonlyArray<string>
  readonly motions: ReadonlyArray<{ readonly id: string; readonly motion: Motion }>
  readonly size: { readonly width: number; readonly height: number } | null
}

interface StateProps {
  readonly values: ReadonlyArray<string>
  readonly isRoot?: boolean | undefined
  readonly rtl?: boolean | undefined
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
}

/**
 * The model after the value becomes `value`: `usePrevious`, the panels that
 * are still leaving, each panel's `data-motion` and whether the viewport and
 * the indicator are mounted.
 */
const transition = (props: StateProps, model: StateModel, value: string): StateModel => {
  if (value === model.value) return model
  const isRoot = props.isRoot !== false
  const values = props.rtl === true ? [...props.values].reverse() : props.values
  const oldActive = isRoot ? model.value || model.previous : model.value
  const previous = model.value
  const active = isRoot ? value || previous : value
  let exiting = model.exiting.filter((id) => id !== active)
  if ((isRoot ? model.viewportMounted : true) && oldActive !== "" && oldActive !== active && !exiting.includes(oldActive)) {
    exiting = [...exiting, oldActive]
  }
  const motions = props.values.map((id) => ({
    id,
    motion: motionOf(values, value, previous, id, model.motions.find((entry) => entry.id === id)?.motion ?? null)
  }))
  return {
    ...model,
    value,
    previous,
    viewportMounted: value !== "" ? true : model.viewportMounted,
    indicatorMounted: value !== "" ? true : model.indicatorMounted,
    exiting,
    motions
  }
}

/** The model to draw: a controlled value that has moved is applied at once. */
const effective = (props: StateProps, model: StateModel): StateModel =>
  props.value !== undefined && props.value !== model.value ? transition(props, model, props.value) : model

const NavigationMenuState = Html.component({
  name: "NavigationMenuState",
  props: Schema.Struct({
    values: Schema.Array(Schema.String),
    isRoot: Schema.optional(Schema.Boolean),
    rtl: Schema.optional(Schema.Boolean),
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    delayDuration: Schema.optional(Schema.Number),
    skipDelayDuration: Schema.optional(Schema.Number),
    vertical: Schema.optional(Schema.Boolean),
    manual: Schema.optional(Schema.Boolean),
    disableToggle: Schema.optional(Schema.Boolean)
  }),
  model: Schema.Struct({
    value: Schema.String,
    previous: Schema.String,
    viewportMounted: Schema.Boolean,
    indicatorMounted: Schema.Boolean,
    exiting: Schema.Array(Schema.String),
    motions: Schema.Array(MotionEntry),
    size: Schema.NullOr(Schema.Struct({ width: Schema.Number, height: Schema.Number }))
  }),
  message: Message,
  events: Events
} as any).make({
  init: ($: any) => {
    const value = $.props.value ?? $.props.defaultValue ?? ""
    return {
      value,
      previous: "",
      viewportMounted: value !== "",
      indicatorMounted: value !== "",
      exiting: [],
      motions: $.props.values.map((id: string) => ({ id, motion: null })),
      size: null
    }
  },
  update: {
    SetValue: ($: any, { value }: { value: string }) => {
      const model = $.model as StateModel
      const shown = $.props.value ?? model.value
      if (value === shown) return model
      // Controlled: only the owner moves the value.
      if ($.props.value !== undefined) return $.emit(Events.ValueChanged({ value }))
      return $.evolve(transition($.props, model, value)).emit(Events.ValueChanged({ value }))
    },
    Synced: ($: any, { value }: { value: string }) => transition($.props, $.model, value),
    ContentExited: ($: any, { value }: { value: string }) => {
      const model = $.model as StateModel
      const active = $.props.isRoot === false ? model.value : model.value || model.previous
      return value === active ? model : $.evolve({ exiting: model.exiting.filter((id) => id !== value) })
    },
    ViewportExited: ($: any) =>
      $.model.value === "" ? $.evolve({ viewportMounted: false, exiting: [], size: null }) : $.model,
    IndicatorExited: ($: any) => ($.model.value === "" ? $.evolve({ indicatorMounted: false }) : $.model),
    Sized: ($: any, { width, height }: { width: number; height: number }) =>
      $.model.size?.width === width && $.model.size?.height === height
        ? $.model
        : $.evolve({ size: { width, height } })
  },
  parts: (p: any, rawModel: any) => {
    const props = p.props as StateProps & {
      readonly delayDuration?: number
      readonly skipDelayDuration?: number
      readonly vertical?: boolean
      readonly manual?: boolean
      readonly disableToggle?: boolean
    }
    const model = effective(props, rawModel as StateModel)
    const isRoot = props.isRoot !== false
    const root = NavRoot({
      value: model.value,
      delay: props.delayDuration ?? 200,
      skipDelay: props.skipDelayDuration ?? 300,
      isRoot,
      controlled: props.value !== undefined,
      vertical: props.vertical === true,
      rtl: props.rtl === true,
      manual: props.manual === true,
      disableToggle: props.disableToggle !== false
    })
    return {
      value: model.value,
      previous: model.previous,
      viewportMounted: model.viewportMounted,
      indicatorMounted: model.indicatorMounted,
      exiting: model.exiting,
      motions: model.motions,
      size: model.size,
      baseId: p.id("navigation-menu") as string,
      root: p.part("nav", (b: any) => b.onMount(root)),
      subRoot: p.part("div", (b: any) => b.onMount(root)),
      viewport: p.part("div", (b: any) =>
        b.onMount(NavViewport({ present: model.value !== "", active: model.value || model.previous }))),
      content: p.part("div", (b: any, id: string, present: boolean) => b.onMount(NavContent({ present, id }))),
      indicator: p.part("div", (b: any) =>
        b.onMount(
          NavIndicator({
            present: model.value !== "",
            value: model.value || model.previous,
            vertical: props.vertical === true
          })
        ))
    }
  }
} as any) as any

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

type ClassOption = { readonly className?: string | undefined }

const rootClass = "relative z-10 flex max-w-max flex-1 items-center justify-center"
const listClass = "group flex flex-1 list-none items-center justify-center space-x-1"
const triggerStyle =
  "group inline-flex h-10 w-max items-center justify-center rounded-md bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none disabled:pointer-events-none disabled:opacity-50 data-[active]:bg-accent/50 data-[state=open]:bg-accent/50"
const contentClass =
  "left-0 top-0 w-full data-[motion^=from-]:animate-in data-[motion^=to-]:animate-out data-[motion^=from-]:fade-in data-[motion^=to-]:fade-out data-[motion=from-end]:slide-in-from-right-52 data-[motion=from-start]:slide-in-from-left-52 data-[motion=to-end]:slide-out-to-right-52 data-[motion=to-start]:slide-out-to-left-52 md:absolute md:w-auto "
const viewportClass =
  "origin-top relative mt-1.5 h-[var(--radix-navigation-menu-viewport-height)] w-full overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-90 md:w-[var(--radix-navigation-menu-viewport-width)]"
const indicatorClass =
  "top-full z-[1] flex h-1.5 items-end justify-center overflow-hidden data-[state=visible]:animate-in data-[state=hidden]:animate-out data-[state=hidden]:fade-out data-[state=visible]:fade-in"
const visuallyHidden =
  "position:absolute;border:0;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0, 0, 0, 0);white-space:nowrap;word-wrap:normal"

/** `navigationMenuTriggerStyle()`: the class string of a trigger. */
const navigationMenuTriggerStyle = (): string => triggerStyle

export interface NavigationMenuTriggerSpec extends ClassOption {
  readonly kind: "trigger"
  readonly children: ReadonlyArray<unknown>
}

export interface NavigationMenuContentSpec extends ClassOption {
  readonly kind: "content"
  readonly children: ReadonlyArray<unknown>
}

export interface NavigationMenuItemSpec extends ClassOption {
  readonly kind: "item"
  readonly value: string
  readonly parts: ReadonlyArray<NavigationMenuTriggerSpec | NavigationMenuContentSpec | unknown>
}

/** `<NavigationMenuTrigger className>`: the label, then the chevron. */
const NavigationMenuTrigger = (options: ClassOption, ...children: ReadonlyArray<unknown>): NavigationMenuTriggerSpec => ({
  kind: "trigger",
  ...(options.className === undefined ? {} : { className: options.className }),
  children
})

/** `<NavigationMenuContent className>`: the panel shown in the viewport. */
const NavigationMenuContent = (options: ClassOption, ...children: ReadonlyArray<unknown>): NavigationMenuContentSpec => ({
  kind: "content",
  ...(options.className === undefined ? {} : { className: options.className }),
  children
})

/**
 * `<NavigationMenuItem value>`: a trigger with its content, or a link (an
 * element builder from `NavigationMenuLink`).
 */
const NavigationMenuItem = (
  options: ClassOption & { readonly value?: string | undefined },
  ...parts: ReadonlyArray<NavigationMenuTriggerSpec | NavigationMenuContentSpec | unknown>
): NavigationMenuItemSpec => ({
  kind: "item",
  value: options.value ?? "",
  ...(options.className === undefined ? {} : { className: options.className }),
  parts
})

/**
 * `<NavigationMenuLink active className href>`: an `<a>` in an item or in a
 * panel. A press on one in a panel closes the menu.
 */
const NavigationMenuLink = <M>(
  h: Html.H<M>,
  options: ClassOption & { readonly href?: string | undefined; readonly active?: boolean | undefined } = {}
) => {
  let link = h.a
    .attr("data-radix-collection-item", "")
    .attr("data-nm-link", "")
    .attr("class", options.className)
  if (options.href !== undefined) link = link.attr("href", options.href)
  if (options.active === true) link = link.attr("data-active", "").attr("aria-current", "page")
  return link
}

interface MenuOptions extends ClassOption {
  /** Tells two menus in one view apart. */
  readonly key?: string | undefined
  /** `<NavigationMenuList className>`. */
  readonly listClassName?: string | undefined
  readonly defaultValue?: string | undefined
  /** Controlled: the open item's value, `""` when none is. */
  readonly value?: string | undefined
  /** Called with the open item's value, `""` when none is. */
  readonly onValueChange?: ((value: string) => unknown) | undefined
  /** `"vertical"` flips the entry key to ArrowRight and the indicator to the y axis. */
  readonly orientation?: "horizontal" | "vertical" | undefined
  /** The reading direction; a sub menu has to repeat the root's. */
  readonly dir?: "ltr" | "rtl" | undefined
  /** `"manual"`: hovering does not open an item. */
  readonly activationMode?: "automatic" | "manual" | undefined
  /** `<NavigationMenuIndicator className>`. */
  readonly indicator?: ClassOption | undefined
  readonly items: ReadonlyArray<NavigationMenuItemSpec>
}

export interface NavigationMenuOptions extends MenuOptions {
  /** `<NavigationMenuViewport className>`. */
  readonly viewportClassName?: string | undefined
  readonly delayDuration?: number | undefined
  readonly skipDelayDuration?: number | undefined
}

export interface NavigationMenuSubOptions extends MenuOptions {
  /** `false` lets a press on the open item's trigger close it. Radix: `true`. */
  readonly disableToggle?: boolean | undefined
}

const isSpec = <K extends string>(part: unknown, kind: K): part is { readonly kind: K; readonly className?: string; readonly children: ReadonlyArray<unknown> } =>
  typeof part === "object" && part !== null && (part as { kind?: unknown }).kind === kind

const menu = <M>(
  h: Html.H<M>,
  options: NavigationMenuOptions & NavigationMenuSubOptions,
  isRoot: boolean
) => {
  const values = options.items.map((item) => item.value).filter((value) => value !== "")
  const vertical = options.orientation === "vertical"
  const orientation = vertical ? "vertical" : "horizontal"
  const dir = options.dir ?? "ltr"
  return (NavigationMenuState as any)(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      values,
      isRoot,
      rtl: dir === "rtl",
      vertical,
      manual: options.activationMode === "manual",
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ...(options.delayDuration === undefined ? {} : { delayDuration: options.delayDuration }),
      ...(options.skipDelayDuration === undefined ? {} : { skipDelayDuration: options.skipDelayDuration }),
      ...(options.disableToggle === undefined ? {} : { disableToggle: options.disableToggle })
    },
    onEmit: { ValueChanged: ({ value }: { value: string }) => options.onValueChange?.(value) as M | undefined },
    view: (parts: any) => {
      const { value, previous, baseId } = parts
      const open = value !== ""
      const active: string = isRoot ? value || previous : value
      const triggerId = (item: string) => `${baseId}-trigger-${item}`
      const contentId = (item: string) => `${baseId}-content-${item}`
      const motionFor = (id: string): Motion =>
        (parts.motions.find((entry: { id: string }) => entry.id === id)?.motion ?? null) as Motion

      // `NavigationMenuContent` of a sub menu: the panel in place, for as long
      // as it is open or leaving.
      const panel = (item: NavigationMenuItemSpec) => {
        const content = item.parts.find((part) => isSpec(part, "content")) as NavigationMenuContentSpec | undefined
        if (content === undefined) return undefined
        if (isRoot && !parts.viewportMounted) return undefined
        const isActive = item.value === active
        if (!isActive && !parts.exiting.includes(item.value)) return undefined
        const motion = motionFor(item.value)
        let element = h.div
          .attr("id", contentId(item.value))
          .attr("aria-labelledby", triggerId(item.value))
          .attr("data-motion", motion ?? undefined)
          .attr("data-state", item.value === value ? "open" : "closed")
          .attr("data-orientation", orientation)
          .attr("dir", dir)
          .attr("data-nm-content", item.value)
          .attr("data-nm-group", "")
          .attr("class", cn(contentClass, content.className))
          .key(`content-${item.value}`)
        if (isRoot && !open) element = element.attr("style", "pointer-events:none")
        element = parts.content(element, item.value, isActive)
        return element.children(...(content.children as any))
      }

      const listItems = options.items.map((item) => {
        const trigger = item.parts.find((part) => isSpec(part, "trigger")) as NavigationMenuTriggerSpec | undefined
        const isOpen = item.value === value
        const children = item.parts
          .filter((part) => !isSpec(part, "trigger") && !isSpec(part, "content"))
          .map((part) => part as any)
        const triggerNodes =
          trigger === undefined
            ? []
            : [
              h.button
                .attr("id", triggerId(item.value))
                .attr("data-state", isOpen ? "open" : "closed")
                .attr("aria-expanded", isOpen ? "true" : "false")
                .attr("aria-controls", isOpen ? contentId(item.value) : undefined)
                .attr("data-radix-collection-item", "")
                .attr("data-nm-trigger", item.value)
                .attr("class", cn(triggerStyle, "group", trigger.className))
                .children(
                  ...(trigger.children as any),
                  " ",
                  Icon(h, ChevronDown, {
                    className:
                      "relative top-[0.0625rem] ml-1 h-3 w-3 transition duration-base group-data-[state=open]:rotate-180",
                    attrs: { "aria-hidden": "true" }
                  })
                ),
              ...(isOpen && (!isRoot || parts.viewportMounted)
                ? [
                  h.span
                    .attr("aria-hidden", "true")
                    .attr("tabindex", "0")
                    .attr("style", visuallyHidden)
                    .attr("data-nm-proxy", item.value)
                    .key(`proxy-${item.value}`),
                  ...(isRoot ? [h.span.attr("aria-owns", contentId(item.value)).key(`owns-${item.value}`)] : [])
                ]
                : [])
            ]
        const inline = isRoot ? undefined : panel(item)
        return h.li
          .attr("class", item.className)
          .key(`item-${item.value || "link"}`)
          .children(...triggerNodes, ...children, ...(inline === undefined ? [] : [inline]))
      })

      const contents = isRoot ? options.items.flatMap((item) => {
        const element = panel(item)
        return element === undefined ? [] : [element]
      }) : []

      const size = parts.size as { width: number; height: number } | null
      const viewportStyle = [
        open ? "" : "pointer-events:none;",
        size === null ? "" : `--radix-navigation-menu-viewport-width:${size.width}px;--radix-navigation-menu-viewport-height:${size.height}px;`
      ].join("")

      const list = h.ul
        .attr("data-orientation", orientation)
        .attr("class", cn(listClass, options.listClassName))
        .children(...listItems)
      const track = h.div.attr("style", "position: relative;").children(
        // Only the root's list is a focus group (it carries `dir`).
        isRoot ? list.attr("dir", dir).attr("data-nm-group", "") : list,
        options.indicator !== undefined && parts.indicatorMounted
          ? parts
            .indicator(
              h.div
                .attr("aria-hidden", "true")
                .attr("data-state", open ? "visible" : "hidden")
                .attr("data-orientation", orientation)
                .attr("class", cn(indicatorClass, options.indicator.className))
                .attr("style", vertical ? "position:absolute;top:0px" : "position:absolute;left:0px")
                .key("indicator")
            )
            .children(h.div.attr("class", "relative top-[60%] h-2 w-2 rotate-45 rounded-tl-sm bg-border shadow-md"))
          : ""
      )

      if (!isRoot) {
        return parts
          .subRoot(
            h.div
              .attr("data-orientation", orientation)
              .attr("data-nm-menu", "")
              .attr("class", options.className)
          )
          .children(track)
      }

      return parts
        .root(
          h.nav
            .attr("aria-label", "Main")
            .attr("data-orientation", orientation)
            .attr("dir", dir)
            .attr("data-nm-root", "")
            .attr("data-nm-menu", "")
            .attr("class", cn(rootClass, options.className))
        )
        .children(
          track,
          h.div.attr("class", "absolute left-0 top-full flex justify-center").children(
            parts.viewportMounted
              ? parts
                .viewport(
                  h.div
                    .attr("data-state", open ? "open" : "closed")
                    .attr("data-orientation", orientation)
                    .attr("data-nm-viewport", "")
                    .attr("class", cn(viewportClass, (options as NavigationMenuOptions).viewportClassName))
                    .attr("style", viewportStyle === "" ? undefined : viewportStyle)
                    .key("viewport")
                )
                .children(...contents)
              : ""
          )
        )
    }
  })
}

/**
 * `<NavigationMenu>`: the list of items, the viewport and the indicator.
 *
 * ```ts
 * NavigationMenu(h, {
 *   items: [
 *     NavigationMenuItem(
 *       { value: "start" },
 *       NavigationMenuTrigger({}, "Getting started"),
 *       NavigationMenuContent({}, h.ul.class("grid gap-3 p-6").children(...))
 *     ),
 *     NavigationMenuItem({ value: "docs" }, NavigationMenuLink(h, { href: "/docs", className: navigationMenuTriggerStyle() }).children("Docs"))
 *   ]
 * })
 * ```
 */
const NavigationMenu = <M>(h: Html.H<M>, options: NavigationMenuOptions) => menu(h, options, true)

/**
 * `<NavigationMenuSub>`: a menu inside a panel. Its panels open in place (no
 * viewport), a hover opens an item at once and never closes it, and a press
 * keeps it open. Put the result among a panel's children.
 */
const NavigationMenuSub = <M>(h: Html.H<M>, options: NavigationMenuSubOptions) => menu(h, options, false)

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuSub,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle
}
