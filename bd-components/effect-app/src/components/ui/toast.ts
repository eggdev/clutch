import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { Icon, X } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Toast: Radix Toast as shadcn styles it.
//
// `ToastProvider` is Radix's context, here the options object that the viewport
// and the toasts share. `ToastViewport` is the landmark region and the `<ol>`
// that holds the toasts, with the F8 hotkey, the pause on hover and focus, and
// the tab order through the toasts. `Toast` is one `<li>`: its timer, swipe
// gesture, Escape, exit animation and announcement are Radix's. A toast that
// finished its exit animation reports `onExited`, and whoever draws it stops
// (Radix's `Presence` unmounts it on the spot).

export type SwipeDirection = "up" | "down" | "left" | "right"

export interface ToastProviderOptions {
  /** Announced before each toast's text. Default `"Notification"`. */
  readonly label?: string | undefined
  /** Milliseconds before a toast closes by itself. Default 5000. */
  readonly duration?: number | undefined
  readonly swipeDirection?: SwipeDirection | undefined
  /** Pixels a swipe must travel to dismiss. Default 50. */
  readonly swipeThreshold?: number | undefined
}

export interface ToastProviderConfig {
  readonly label: string
  readonly duration: number
  readonly swipeDirection: SwipeDirection
  readonly swipeThreshold: number
}

const ToastProvider = (options: ToastProviderOptions = {}): ToastProviderConfig => ({
  label: options.label ?? "Notification",
  duration: options.duration ?? 5000,
  swipeDirection: options.swipeDirection ?? "right",
  swipeThreshold: options.swipeThreshold ?? 50
})

const VIEWPORT_PAUSE = "toast.viewportPause"
const VIEWPORT_RESUME = "toast.viewportResume"

/** Radix's `isClosePausedRef`, one per viewport. */
const viewportPaused = new WeakMap<Element, boolean>()

// -----------------------------------------------------------------------------
// Viewport
// -----------------------------------------------------------------------------

const visuallyHidden = {
  position: "fixed",
  border: "0",
  width: "1px",
  height: "1px",
  padding: "0",
  margin: "-1px",
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  wordWrap: "normal"
} as const

const getTabbableCandidates = (container: HTMLElement) => {
  const nodes: Array<HTMLElement> = []
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) => {
      const element = node as HTMLInputElement
      const isHiddenInput = element.tagName === "INPUT" && element.type === "hidden"
      if (element.disabled || element.hidden || isHiddenInput) return NodeFilter.FILTER_SKIP
      return element.tabIndex >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
    }
  })
  while (walker.nextNode()) nodes.push(walker.currentNode as HTMLElement)
  return nodes
}

const focusFirst = (candidates: ReadonlyArray<HTMLElement>) => {
  const previouslyFocusedElement = document.activeElement
  return candidates.some((candidate) => {
    if (candidate === previouslyFocusedElement) return true
    candidate.focus()
    return document.activeElement !== previouslyFocusedElement
  })
}

const ViewportBehavior = Mount.make(
  "ToastViewport",
  { args: { hotkey: Schema.String } },
  (node: unknown, args) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const wrapper = node
      const hotkey = args.hotkey.split("+").filter((key) => key !== "")
      const viewport = () => wrapper.querySelector<HTMLElement>(":scope > ol")
      const headProxy = () => {
        const first = wrapper.firstElementChild
        return first instanceof HTMLElement && first.tagName === "SPAN" ? first : null
      }
      const tailProxy = () => {
        const last = wrapper.lastElementChild
        return last instanceof HTMLElement && last.tagName === "SPAN" && last !== headProxy() ? last : null
      }

      const onHotkey = (event: KeyboardEvent) => {
        const pressed = hotkey.length !== 0 &&
          hotkey.every((key) => (event as unknown as Record<string, unknown>)[key] || event.code === key)
        if (pressed) viewport()?.focus()
      }

      const handlePause = () => {
        const list = viewport()
        if (list === null || viewportPaused.get(list) === true) return
        list.dispatchEvent(new CustomEvent(VIEWPORT_PAUSE))
        viewportPaused.set(list, true)
      }
      const handleResume = () => {
        const list = viewport()
        if (list === null || viewportPaused.get(list) !== true) return
        list.dispatchEvent(new CustomEvent(VIEWPORT_RESUME))
        viewportPaused.set(list, false)
      }
      const handleFocusOutResume = (event: FocusEvent) => {
        if (!wrapper.contains(event.relatedTarget as Node | null)) handleResume()
      }
      const handlePointerLeaveResume = () => {
        if (!wrapper.contains(document.activeElement)) handleResume()
      }

      const sortedCandidates = (tabbingDirection: "forwards" | "backwards") => {
        const items = Array.from(viewport()?.querySelectorAll<HTMLElement>(":scope > li") ?? [])
        const candidates = items.map((item) => {
          const list = [item, ...getTabbableCandidates(item)]
          return tabbingDirection === "forwards" ? list : list.reverse()
        })
        return (tabbingDirection === "forwards" ? candidates.reverse() : candidates).flat()
      }

      const onViewportKeyDown = (event: KeyboardEvent) => {
        const list = viewport()
        if (list === null) return
        const isMetaKey = event.altKey || event.ctrlKey || event.metaKey
        const isTabKey = event.key === "Tab" && !isMetaKey
        if (!isTabKey) return
        const focusedElement = document.activeElement
        const isTabbingBackwards = event.shiftKey
        const targetIsViewport = event.target === list
        if (targetIsViewport && isTabbingBackwards) {
          headProxy()?.focus()
          return
        }
        const direction = isTabbingBackwards ? "backwards" : "forwards"
        const candidates = sortedCandidates(direction)
        const index = candidates.findIndex((candidate) => candidate === focusedElement)
        if (focusFirst(candidates.slice(index + 1))) {
          event.preventDefault()
        } else {
          if (isTabbingBackwards) headProxy()?.focus()
          else tailProxy()?.focus()
        }
      }

      // The proxies' `onFocus`: focus arriving from outside the viewport goes to the toasts.
      const onFocusIn = (event: FocusEvent) => {
        const proxy = event.target
        const list = viewport()
        if (list === null || !(proxy instanceof HTMLElement)) return
        const isHead = proxy === headProxy()
        const isTail = proxy === tailProxy()
        if (!isHead && !isTail) return
        const isFocusFromOutsideViewport = !list.contains(event.relatedTarget as Node | null)
        if (isFocusFromOutsideViewport) focusFirst(sortedCandidates(isHead ? "forwards" : "backwards"))
      }

      document.addEventListener("keydown", onHotkey)
      wrapper.addEventListener("focusin", handlePause)
      wrapper.addEventListener("focusout", handleFocusOutResume)
      wrapper.addEventListener("pointermove", handlePause)
      wrapper.addEventListener("pointerleave", handlePointerLeaveResume)
      wrapper.addEventListener("keydown", onViewportKeyDown)
      wrapper.addEventListener("focusin", onFocusIn)
      window.addEventListener("blur", handlePause)
      window.addEventListener("focus", handleResume)
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          document.removeEventListener("keydown", onHotkey)
          wrapper.removeEventListener("focusin", handlePause)
          wrapper.removeEventListener("focusout", handleFocusOutResume)
          wrapper.removeEventListener("pointermove", handlePause)
          wrapper.removeEventListener("pointerleave", handlePointerLeaveResume)
          wrapper.removeEventListener("keydown", onViewportKeyDown)
          wrapper.removeEventListener("focusin", onFocusIn)
          window.removeEventListener("blur", handlePause)
          window.removeEventListener("focus", handleResume)
        })
      )
      return yield* Effect.never
    }).pipe(Effect.scoped)
)

const viewportClass =
  "fixed top-0 z-[100] flex max-h-screen w-full flex-col-reverse p-4 sm:bottom-0 sm:right-0 sm:top-auto sm:flex-col md:max-w-[26.25rem]"

export interface ToastViewportOptions<C> {
  readonly className?: string | undefined
  /** Radix's `hotkey`, default `["F8"]`. */
  readonly hotkey?: ReadonlyArray<string> | undefined
  /** Radix's `label`, default `"Notifications ({hotkey})"`. */
  readonly label?: string | undefined
  /** The toasts, as `<li>` builders from `Toast`. */
  readonly children: C
  /** A mount for the `<ol>`, the element that holds the toasts. */
  readonly listMount?: any
}

const ToastViewport = <M, C extends View.Children<M, any>>(
  h: Html.H<M>,
  options: ToastViewportOptions<C>
) => {
  const hotkey = options.hotkey ?? ["F8"]
  const hotkeyLabel = hotkey.join("+").replace(/Key/g, "").replace(/Digit/g, "")
  const label = options.label ?? "Notifications ({hotkey})"
  const hasToasts = options.children.length > 0
  return h.div
    .attr("role", "region")
    .attr("aria-label", label.replace("{hotkey}", hotkeyLabel))
    .attr("tabindex", "-1")
    .style({ pointerEvents: hasToasts ? undefined : "none" })
    .onMount(ViewportBehavior({ hotkey: hotkey.join("+") }))
    .children(
      hasToasts && h.span.key("head").attr("tabindex", "0").style(visuallyHidden),
      (options.listMount === undefined ? h.ol : h.ol.onMount(options.listMount))
        .key("viewport")
        .attr("tabindex", "-1")
        .attr("class", cn(viewportClass, options.className))
        .children(options.children),
      hasToasts && h.span.key("tail").attr("tabindex", "0").style(visuallyHidden)
    )
}

// -----------------------------------------------------------------------------
// One toast
// -----------------------------------------------------------------------------

const ToastMsg = UiSchema.TaggedEnum({
  Closed: {},
  ExitEnded: {}
})

export const ToastEvents = UiSchema.TaggedEnum({
  OpenChange: { open: Schema.Boolean },
  Exited: {}
})

type ToastMessage = typeof ToastMsg.Type

const isHTMLElement = (node: Node): node is HTMLElement => node.nodeType === node.ELEMENT_NODE

/** Radix's `getAnnounceTextContent`: the text a screen reader should hear. */
const announceTextOf = (container: HTMLElement): Array<string> => {
  const textContent: Array<string> = []
  Array.from(container.childNodes).forEach((node) => {
    if (node.nodeType === node.TEXT_NODE && node.textContent) textContent.push(node.textContent)
    if (isHTMLElement(node)) {
      const isHidden = node.ariaHidden || node.hidden || node.style.display === "none"
      const isExcluded = node.dataset.radixToastAnnounceExclude === ""
      if (!isHidden) {
        if (isExcluded) {
          const altText = node.dataset.radixToastAnnounceAlt
          if (altText) textContent.push(altText)
        } else {
          textContent.push(...announceTextOf(node))
        }
      }
    }
  })
  return textContent
}

const isDeltaInDirection = (delta: { x: number; y: number }, direction: SwipeDirection, threshold = 0) => {
  const deltaX = Math.abs(delta.x)
  const deltaY = Math.abs(delta.y)
  const isDeltaX = deltaX > deltaY
  if (direction === "left" || direction === "right") return isDeltaX && deltaX > threshold
  return !isDeltaX && deltaY > threshold
}

/** Radix's layer stack: Escape outside the toasts closes the newest one. */
const layers: Array<HTMLElement> = []

const ToastBehavior = Mount.makeStream(
  "ToastBehavior",
  {
    args: {
      open: Schema.Boolean,
      duration: Schema.Number,
      swipeDirection: Schema.String,
      swipeThreshold: Schema.Number,
      label: Schema.String,
      announce: Schema.String
    }
  },
  (node: unknown, args, changes) =>
    Stream.callback<ToastMessage>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const li = node
        const offer = (message: ToastMessage) => Queue.offerUnsafe(queue, message)
        let current = args
        const viewport = () => li.parentElement

        const handleClose = () => {
          if (li.contains(document.activeElement)) viewport()?.focus()
          offer(ToastMsg.Closed())
        }

        // The timer: paused by the viewport, resumed with what was left.
        let closeTimer: ReturnType<typeof setTimeout> | undefined
        let startTime = 0
        let remaining = current.duration
        const startTimer = (duration: number) => {
          if (!duration || duration === Infinity) return
          clearTimeout(closeTimer)
          startTime = Date.now()
          closeTimer = setTimeout(handleClose, duration)
        }
        const onPause = () => {
          remaining = remaining - (Date.now() - startTime)
          clearTimeout(closeTimer)
        }
        const onResume = () => startTimer(remaining)
        const list = viewport()
        list?.addEventListener(VIEWPORT_PAUSE, onPause)
        list?.addEventListener(VIEWPORT_RESUME, onResume)
        remaining = current.duration
        if (current.open && !(list !== null && viewportPaused.get(list) === true)) startTimer(current.duration)

        // Escape: on a toast it closes that toast, elsewhere the newest one.
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key !== "Escape") return
          if (!event.defaultPrevented) handleClose()
        }
        const onDocumentKeyDown = (event: KeyboardEvent) => {
          if (event.key !== "Escape" || event.defaultPrevented) return
          if (layers[layers.length - 1] !== li) return
          const items = Array.from(viewport()?.querySelectorAll(":scope > li") ?? [])
          const isFocusInToast = items.some((item) => item.contains(event.target as Node | null))
          if (!isFocusInToast) handleClose()
        }
        li.addEventListener("keydown", onKeyDown)
        document.addEventListener("keydown", onDocumentKeyDown, true)
        layers.push(li)

        // Pressing the action or the close button moves focus to the viewport first.
        const onClick = (event: MouseEvent) => {
          if (event.defaultPrevented) return
          const target = event.target as Element | null
          const excluded = target?.closest("[data-radix-toast-announce-exclude]")
          if (excluded !== null && excluded !== undefined && li.contains(excluded) && li.contains(document.activeElement)) {
            viewport()?.focus()
          }
        }
        li.addEventListener("click", onClick)

        // The swipe gesture.
        let pointerStart: { x: number; y: number } | null = null
        let swipeDelta: { x: number; y: number } | null = null
        const onPointerDown = (event: PointerEvent) => {
          if (event.button !== 0) return
          pointerStart = { x: event.clientX, y: event.clientY }
        }
        const onPointerMove = (event: PointerEvent) => {
          if (pointerStart === null) return
          const x = event.clientX - pointerStart.x
          const y = event.clientY - pointerStart.y
          const hasSwipeMoveStarted = Boolean(swipeDelta)
          const direction = current.swipeDirection as SwipeDirection
          const isHorizontalSwipe = ["left", "right"].includes(direction)
          const clamp = ["left", "up"].includes(direction) ? Math.min : Math.max
          const clampedX = isHorizontalSwipe ? clamp(0, x) : 0
          const clampedY = !isHorizontalSwipe ? clamp(0, y) : 0
          const moveStartBuffer = event.pointerType === "touch" ? 10 : 2
          const delta = { x: clampedX, y: clampedY }
          if (hasSwipeMoveStarted) {
            swipeDelta = delta
            li.setAttribute("data-swipe", "move")
            li.style.setProperty("--radix-toast-swipe-move-x", `${delta.x}px`)
            li.style.setProperty("--radix-toast-swipe-move-y", `${delta.y}px`)
          } else if (isDeltaInDirection(delta, direction, moveStartBuffer)) {
            swipeDelta = delta
            li.setAttribute("data-swipe", "start")
            ;(event.target as Element).setPointerCapture(event.pointerId)
          } else if (Math.abs(x) > moveStartBuffer || Math.abs(y) > moveStartBuffer) {
            // Swiping the wrong way turns the gesture off for this press.
            pointerStart = null
          }
        }
        const onPointerUp = (event: PointerEvent) => {
          const delta = swipeDelta
          const target = event.target as Element
          if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
          swipeDelta = null
          pointerStart = null
          if (delta) {
            if (isDeltaInDirection(delta, current.swipeDirection as SwipeDirection, current.swipeThreshold)) {
              li.setAttribute("data-swipe", "end")
              li.style.removeProperty("--radix-toast-swipe-move-x")
              li.style.removeProperty("--radix-toast-swipe-move-y")
              li.style.setProperty("--radix-toast-swipe-end-x", `${delta.x}px`)
              li.style.setProperty("--radix-toast-swipe-end-y", `${delta.y}px`)
              offer(ToastMsg.Closed())
            } else {
              li.setAttribute("data-swipe", "cancel")
              li.style.removeProperty("--radix-toast-swipe-move-x")
              li.style.removeProperty("--radix-toast-swipe-move-y")
              li.style.removeProperty("--radix-toast-swipe-end-x")
              li.style.removeProperty("--radix-toast-swipe-end-y")
            }
            // A click that ends a swipe is not a click on what is inside.
            li.addEventListener("click", (clickEvent) => clickEvent.preventDefault(), { once: true })
          }
        }
        li.addEventListener("pointerdown", onPointerDown)
        li.addEventListener("pointermove", onPointerMove)
        li.addEventListener("pointerup", onPointerUp)

        // Presence: a closed toast leaves once its exit animation ends.
        let closing = false
        const onAnimationEnd = (event: AnimationEvent) => {
          if (closing && event.target === li) {
            closing = false
            offer(ToastMsg.ExitEnded())
          }
        }
        li.addEventListener("animationend", onAnimationEnd)
        li.addEventListener("animationcancel", onAnimationEnd)
        const beginExit = () =>
          Effect.gen(function*() {
            // The change arrives with the render that set `data-state="closed"`.
            yield* Effect.yieldNow
            if (!li.isConnected || current.open) return
            const styles = getComputedStyle(li)
            if (styles.display === "none" || styles.animationName === "none") {
              offer(ToastMsg.ExitEnded())
            } else {
              closing = true
            }
          })

        // The announcement: after two frames, hidden text in the body for a second.
        let raf1 = 0
        let raf2 = 0
        let announceTimer: ReturnType<typeof setTimeout> | undefined
        let announcer: HTMLElement | null = null
        const text = announceTextOf(li)
        if (text.length > 0) {
          raf1 = requestAnimationFrame(() => {
            raf2 = requestAnimationFrame(() => {
              announcer = document.createElement("span")
              announcer.setAttribute("role", "status")
              announcer.setAttribute("aria-live", current.announce)
              Object.assign(announcer.style, {
                position: "absolute",
                border: "0",
                width: "1px",
                height: "1px",
                padding: "0",
                margin: "-1px",
                overflow: "hidden",
                clip: "rect(0px, 0px, 0px, 0px)",
                whiteSpace: "nowrap",
                overflowWrap: "normal"
              })
              announcer.textContent = `${current.label} ${text.join("")}`
              document.body.appendChild(announcer)
              announceTimer = setTimeout(() => {
                announcer?.remove()
                announcer = null
              }, 1000)
            })
          })
        }

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            clearTimeout(closeTimer)
            clearTimeout(announceTimer)
            cancelAnimationFrame(raf1)
            cancelAnimationFrame(raf2)
            announcer?.remove()
            list?.removeEventListener(VIEWPORT_PAUSE, onPause)
            list?.removeEventListener(VIEWPORT_RESUME, onResume)
            li.removeEventListener("keydown", onKeyDown)
            document.removeEventListener("keydown", onDocumentKeyDown, true)
            li.removeEventListener("click", onClick)
            li.removeEventListener("pointerdown", onPointerDown)
            li.removeEventListener("pointermove", onPointerMove)
            li.removeEventListener("pointerup", onPointerUp)
            li.removeEventListener("animationend", onAnimationEnd)
            li.removeEventListener("animationcancel", onAnimationEnd)
            const index = layers.indexOf(li)
            if (index > -1) layers.splice(index, 1)
          })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.gen(function*() {
            const before = current
            current = next
            if (next.open !== before.open || next.duration !== before.duration) {
              remaining = next.duration
              const paused = list !== null && viewportPaused.get(list) === true
              if (next.open && !paused) startTimer(next.duration)
              if (!next.open) clearTimeout(closeTimer)
            }
            if (before.open && !next.open) yield* beginExit()
            if (!before.open && next.open) closing = false
          })).pipe(Effect.forkScoped)
      })
    )
)

const ToastState = Html.component({
  name: "Toast",
  props: Schema.Struct({
    open: Schema.optional(Schema.Boolean),
    defaultOpen: Schema.optional(Schema.Boolean),
    duration: Schema.Number,
    type: Schema.String,
    label: Schema.String,
    swipeDirection: Schema.String,
    swipeThreshold: Schema.Number
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: ToastMsg,
  events: ToastEvents
}).make({
  init: ($) => ({ open: $.props.defaultOpen ?? true }),
  update: {
    Closed: ($) => {
      const open = $.props.open ?? $.model.open
      if (!open) return $.model
      // Controlled, it only reports; uncontrolled, it also closes.
      const next = $.evolve($.props.open === undefined ? { open: false } : {})
      return next.emit(ToastEvents.OpenChange({ open: false }))
    },
    ExitEnded: ($) => $.emit(ToastEvents.Exited())
  },
  parts: (p, model) => {
    const open = p.props.open ?? model.open
    return {
      open,
      root: p.part("li", (b) =>
        b
          .attr("tabindex", "0")
          .attr("data-state", open ? "open" : "closed")
          .attr("data-swipe-direction", p.props.swipeDirection)
          .attr("data-radix-collection-item", "")
          .style({ userSelect: "none", touchAction: "none" })
          .onMount(ToastBehavior({
            open,
            duration: p.props.duration,
            swipeDirection: p.props.swipeDirection,
            swipeThreshold: p.props.swipeThreshold,
            label: p.props.label,
            announce: p.props.type === "foreground" ? "assertive" : "polite"
          }))),
      /** The close and action buttons close the toast. */
      closer: p.part("button", (b) => b.on("click", ToastMsg.Closed()))
    }
  }
})

type KitParts = Parameters<Parameters<typeof ToastState>[1]["view"]>[0]
type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type ButtonBuilder<M> = ReturnType<Html.H<M>["button"]["attr"]>

const toastVariants = (variant?: "default" | "destructive" | null) =>
  cn(
    "group pointer-events-auto relative flex w-full items-center justify-between space-x-4 overflow-hidden rounded-md border p-6 pr-8 shadow-lg transition-all data-[swipe=cancel]:translate-x-0 data-[swipe=end]:translate-x-[var(--radix-toast-swipe-end-x)] data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)] data-[swipe=move]:transition-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[swipe=end]:animate-out data-[state=closed]:fade-out-80 data-[state=closed]:slide-out-to-right-full data-[state=open]:slide-in-from-top-full data-[state=open]:sm:slide-in-from-bottom-full",
    variant === "destructive"
      ? "destructive group border-destructive bg-destructive text-destructive-foreground"
      : "border bg-background text-foreground"
  )

export interface ToastParts<M> {
  readonly open: boolean
  /** `<ToastTitle>`. Chain its text. */
  readonly title: (options?: ClassOption) => Div<M>
  /** `<ToastDescription>`. Chain its text. */
  readonly description: (options?: ClassOption) => Div<M>
  /**
   * `<ToastAction altText>`: a button that closes the toast. Chain its label.
   * Radix announces `altText` in its place.
   */
  readonly action: (options: ClassOption & { readonly altText: string }) => ButtonBuilder<M>
  /** `<ToastClose />`, with its X icon. */
  readonly close: (options?: ClassOption) => ButtonBuilder<M>
}

export interface ToastOptions<M, C extends View.Children<M, any>> {
  /** Tells two toasts in one view apart. */
  readonly key?: string | undefined
  readonly variant?: "default" | "destructive" | null | undefined
  readonly className?: string | undefined
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  /** The exit animation ended: draw the toast no more. */
  readonly onExited?: (() => M | undefined) | undefined
  /** Milliseconds, in place of the provider's. */
  readonly duration?: number | undefined
  /** `"foreground"` (default) is announced assertively, `"background"` politely. */
  readonly type?: "foreground" | "background" | undefined
  /** The `<li>`'s children. */
  readonly view: (toast: ToastParts<M>) => C
}

const closeClass =
  "absolute right-2 top-2 rounded-md p-1 text-foreground/50 opacity-0 transition-opacity hover:text-foreground focus:opacity-100 focus:outline-none focus:ring-2 group-hover:opacity-100 group-[.destructive]:text-red-300 group-[.destructive]:hover:text-red-50 group-[.destructive]:focus:ring-red-400 group-[.destructive]:focus:ring-offset-red-600"

const actionClass =
  "inline-flex h-8 shrink-0 items-center justify-center rounded-md border bg-transparent px-3 text-sm font-medium ring-offset-background transition-colors hover:bg-secondary focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 group-[.destructive]:border-muted/40 group-[.destructive]:hover:border-destructive/30 group-[.destructive]:hover:bg-destructive group-[.destructive]:hover:text-destructive-foreground group-[.destructive]:focus:ring-destructive"

const Toast = <M, C extends View.Children<M, any>>(
  h: Html.H<M>,
  provider: ToastProviderConfig,
  options: ToastOptions<M, C>
) =>
  ToastState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.open === undefined ? {} : { open: options.open }),
      ...(options.defaultOpen === undefined ? {} : { defaultOpen: options.defaultOpen }),
      duration: options.duration || provider.duration,
      type: options.type ?? "foreground",
      label: provider.label,
      swipeDirection: provider.swipeDirection,
      swipeThreshold: provider.swipeThreshold
    },
    onEmit: {
      OpenChange: ({ open }: { open: boolean }) => options.onOpenChange?.(open),
      Exited: () => options.onExited?.()
    },
    view: (parts: KitParts) => {
      const toast: ToastParts<M> = {
        open: parts.open,
        title: (o = {}) => h.div.attr("class", cn("text-sm font-semibold", o.className)),
        description: (o = {}) => h.div.attr("class", cn("text-sm opacity-90", o.className)),
        action: (o) =>
          parts.closer(
            h.button
              .attr("type", "button")
              .attr("class", cn(actionClass, o.className))
              .attr("data-radix-toast-announce-exclude", "")
              .attr("data-radix-toast-announce-alt", o.altText || undefined) as any
          ) as any,
        close: (o = {}) =>
          parts.closer(
            h.button
              .attr("type", "button")
              .attr("class", cn(closeClass, o.className))
              .attr("toast-close", "")
              .attr("data-radix-toast-announce-exclude", "") as any
          ).children(Icon(h, X, { className: "h-4 w-4" })) as any
      }
      return parts.root(h.li.attr("class", cn(toastVariants(options.variant), options.className)) as any).children(options.view(toast)) as any
    }
  } as any)

export { Toast, toastVariants, ToastProvider, ToastViewport }
