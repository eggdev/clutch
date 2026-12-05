import { animate, type AnimationPlaybackControls } from "motion"
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { reducedMotion } from "@/lib/motion"
import { behavior, topLayerStyle } from "./_motion-overlay"

const EASE = [0.23, 1, 0.32, 1] as const
const LEAVE = [0.4, 0, 1, 1] as const
const SURFACE = { type: "spring", stiffness: 420, damping: 36, mass: 0.9 } as const

const FOCUSABLE = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "summary",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])"
].join(",")

const focusableWithin = (root: HTMLElement): Array<HTMLElement> =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) =>
      el.tabIndex !== -1 &&
      !el.hasAttribute("inert") &&
      el.getAttribute("aria-hidden") !== "true" &&
      el.getClientRects().length > 0
  )

// Scroll lock is shared by every open modal: the first locks, the last unlocks.
let locks = 0
let releaseLock: (() => void) | null = null

const lockDocumentScroll = () => {
  locks += 1
  if (locks > 1) return
  const body = document.body
  const gap = window.innerWidth - document.documentElement.clientWidth
  const overflow = body.style.overflow
  const paddingRight = body.style.paddingRight
  const base = Number.parseFloat(window.getComputedStyle(body).paddingRight)
  body.style.overflow = "hidden"
  if (gap > 0) body.style.paddingRight = `${(Number.isFinite(base) ? base : 0) + gap}px`
  releaseLock = () => {
    body.style.overflow = overflow
    body.style.paddingRight = paddingRight
  }
}

const unlockDocumentScroll = () => {
  locks = Math.max(0, locks - 1)
  if (locks > 0) return
  releaseLock?.()
  releaseLock = null
}

// Open modals, innermost last: Escape closes only the innermost.
const stack: Array<object> = []

/**
 * The variants of the original: the scrim fades, the panel fades and springs
 * up from a little below and smaller. `closed` is where it enters from,
 * `open` where it rests and `gone` where it leaves to.
 */
const variants = (reduced: boolean) =>
  reduced
    ? {
      backdrop: {
        closed: { opacity: 0 },
        open: { target: { opacity: 1 }, transition: { duration: 0 } },
        gone: { target: { opacity: 0 }, transition: { duration: 0 } }
      },
      panel: {
        closed: { opacity: 0 },
        open: { target: { opacity: 1 }, transition: { duration: 0 } },
        gone: { target: { opacity: 0 }, transition: { duration: 0 } }
      }
    }
    : {
      backdrop: {
        closed: { opacity: 0 },
        open: { target: { opacity: 1 }, transition: { duration: 0.2, ease: EASE } },
        gone: { target: { opacity: 0 }, transition: { duration: 0.15, ease: LEAVE } }
      },
      panel: {
        closed: { opacity: 0, scale: 0.96, y: 12 },
        open: {
          target: { opacity: 1, scale: 1, y: 0 },
          transition: { ...SURFACE, opacity: { duration: 0.16, ease: EASE } }
        },
        gone: {
          target: { opacity: 0, scale: 0.98, y: 6 },
          transition: { duration: 0.15, ease: LEAVE }
        }
      }
    }

/** The first paint of the entering elements, in motion's transform order. */
const closedStyle = (reduced: boolean) => ({
  backdrop: { opacity: "0", touchAction: "none" },
  panel: reduced ? { opacity: "0" } : { opacity: "0", transform: "translateY(12px) scale(0.96)" }
})

const ModalMessage = UiSchema.TaggedEnum({
  Shown: {},
  Exited: {},
  CloseRequested: {}
})

export const ModalEvents = UiSchema.TaggedEnum({
  CloseRequested: {}
})

/**
 * `useModal` and the `AnimatePresence` around it, on the overlay root, whose
 * children are the scrim and the panel: scroll lock, the page behind made
 * inert, Escape (innermost modal only), focus kept inside, focus in and back,
 * the Tab trap, the click on the scrim, and the enter and exit animations. An
 * exit reports `Exited` once the scrim and the panel have both finished.
 */
const ModalEffects = behavior(
  "IxModalEffects",
  {
    present: Schema.Boolean,
    closeOnEscape: Schema.Boolean,
    closeOnBackdrop: Schema.Boolean,
    lockScroll: Schema.Boolean,
    reduced: Schema.Boolean,
    initialFocus: Schema.String
  },
  ({ node: overlay, args, send }) => {
    const backdrop = overlay.children[0] as HTMLElement
    const panel = overlay.children[1] as HTMLElement
    let current = args
    let last: typeof args | undefined
    const requestClose = () => send(ModalMessage.CloseRequested())

    // --- the click on the scrim: down and up must both be outside the panel ---
    let downedOutside = false
    const onPointerDown = (event: PointerEvent) => {
      downedOutside = !(event.target instanceof Node && panel.contains(event.target))
    }
    const onClick = (event: MouseEvent) => {
      if (!current.closeOnBackdrop) return
      if (event.target instanceof Node && panel.contains(event.target)) return
      if (!downedOutside) return
      downedOutside = false
      requestClose()
    }
    overlay.addEventListener("pointerdown", onPointerDown)
    overlay.addEventListener("click", onClick)

    // --- the Tab trap ---
    const onPanelKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return
      const items = focusableWithin(panel)
      if (items.length === 0) {
        event.preventDefault()
        panel.focus({ preventScroll: true })
        return
      }
      const first = items[0]
      const lastItem = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault()
        lastItem.focus({ preventScroll: true })
        return
      }
      if (!event.shiftKey && active === lastItem) {
        event.preventDefault()
        first.focus({ preventScroll: true })
      }
    }
    panel.addEventListener("keydown", onPanelKeyDown)

    // --- effects with dependencies ---
    let undoLock: (() => void) | undefined
    let undoInert: (() => void) | undefined
    let undoEscape: (() => void) | undefined
    let undoFocusIn: (() => void) | undefined
    let undoFocus: (() => void) | undefined

    // The original portals to `body` and sets `inert` on every other child of
    // it. In place, the same set is each sibling of the overlay and of its
    // ancestors, up to `body`.
    const inertOthers = (): (() => void) => {
      const changed: Array<[Element, string | null]> = []
      let node: Element = overlay
      while (node.parentElement !== null) {
        const parent: HTMLElement = node.parentElement
        for (const child of Array.from(parent.children)) {
          if (child === node) continue
          changed.push([child, child.getAttribute("inert")])
          child.setAttribute("inert", "")
        }
        if (parent === document.body) break
        node = parent
      }
      return () => {
        for (const [child, previous] of changed) {
          if (previous === null) child.removeAttribute("inert")
          else child.setAttribute("inert", previous)
        }
      }
    }

    // --- the enter and exit animations ---
    let running: Array<AnimationPlaybackControls> = []
    let generation = 0
    const play = (to: "open" | "gone", from?: "closed") => {
      const id = ++generation
      for (const controls of running) controls.stop()
      const v = variants(current.reduced)
      if (from === "closed") {
        animate(backdrop, v.backdrop.closed as never, { duration: 0 } as never)
        animate(panel, v.panel.closed as never, { duration: 0 } as never)
      }
      running = [
        animate(backdrop, v.backdrop[to].target as never, v.backdrop[to].transition as never),
        animate(panel, v.panel[to].target as never, v.panel[to].transition as never)
      ]
      if (to === "gone") {
        Promise.all(running.map((controls) => controls.finished)).then(
          () => {
            if (id === generation) send(ModalMessage.Exited())
          },
          () => undefined
        )
      }
    }

    const run = (prev: typeof args | undefined, next: typeof args) => {
      const openChanged = prev === undefined || prev.present !== next.present
      const lockChanged = openChanged || prev.lockScroll !== next.lockScroll
      // Cleanups first, then the new effects, as React runs them.
      if (lockChanged) {
        undoLock?.()
        undoLock = undefined
      }
      if (openChanged) {
        undoInert?.()
        undoEscape?.()
        undoFocusIn?.()
        undoFocus?.()
        undoInert = undoEscape = undoFocusIn = undoFocus = undefined
      }
      current = next
      if (lockChanged && next.present && next.lockScroll) {
        lockDocumentScroll()
        undoLock = unlockDocumentScroll
      }
      if (openChanged && next.present) {
        undoInert = inertOthers()

        const token = {}
        stack.push(token)
        const onKeyDown = (event: KeyboardEvent) => {
          if (event.key !== "Escape") return
          if (stack[stack.length - 1] !== token) return
          if (!current.closeOnEscape) return
          event.preventDefault()
          event.stopPropagation()
          requestClose()
        }
        document.addEventListener("keydown", onKeyDown)
        undoEscape = () => {
          document.removeEventListener("keydown", onKeyDown)
          const index = stack.indexOf(token)
          if (index > -1) stack.splice(index, 1)
        }

        const onFocusIn = (event: FocusEvent) => {
          const node = event.target
          if (!(node instanceof Node) || panel.contains(node)) return
          panel.focus({ preventScroll: true })
        }
        document.addEventListener("focusin", onFocusIn)
        undoFocusIn = () => document.removeEventListener("focusin", onFocusIn)

        const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
        const preferred = current.initialFocus === "" ? null : panel.querySelector<HTMLElement>(current.initialFocus)
        ;(preferred ?? focusableWithin(panel)[0] ?? panel).focus({ preventScroll: true })
        undoFocus = () => {
          if (previous !== null && previous.isConnected) previous.focus({ preventScroll: true })
        }
      }
      if (prev === undefined) {
        send(ModalMessage.Shown())
        play("open", "closed")
      } else if (openChanged) {
        play(next.present ? "open" : "gone")
      }
    }
    run(undefined, args)
    last = args

    const cleanup = (() => {
      generation++
      for (const controls of running) controls.stop()
      overlay.removeEventListener("pointerdown", onPointerDown)
      overlay.removeEventListener("click", onClick)
      panel.removeEventListener("keydown", onPanelKeyDown)
      undoLock?.()
      undoInert?.()
      undoEscape?.()
      undoFocusIn?.()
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

const ModalState = Html.component({
  name: "IxModal",
  props: Schema.Struct({
    open: Schema.Boolean,
    closeOnEscape: Schema.Boolean,
    closeOnBackdrop: Schema.Boolean,
    lockScroll: Schema.Boolean,
    initialFocus: Schema.String
  }),
  model: Schema.Struct({ shown: Schema.Boolean }),
  message: ModalMessage,
  events: ModalEvents
}).make({
  init: ($) => ({ shown: $.props.open }),
  update: {
    Shown: ($) => $.evolve({ shown: true }),
    Exited: ($) => $.evolve({ shown: false }),
    CloseRequested: ($) => $.emit(ModalEvents.CloseRequested())
  },
  parts: (p, model) => ({
    rendered: p.props.open || model.shown,
    root: p.part((b: any) =>
      b.onMount(
        ModalEffects({
          present: p.props.open,
          closeOnEscape: p.props.closeOnEscape,
          closeOnBackdrop: p.props.closeOnBackdrop,
          lockScroll: p.props.lockScroll,
          reduced: reducedMotion(),
          initialFocus: p.props.initialFocus
        }).pipe(Mount.map((message: unknown) => message))
      )
    ),
    close: p.part((b: any) => b.on("click", ModalMessage.CloseRequested()))
  })
})

export interface ModalOptions<M> {
  /** Tells two modals in one view apart. */
  readonly key?: string | undefined
  readonly open: boolean
  readonly onClose: () => M | undefined
  readonly title: any
  readonly description?: any
  readonly children?: any
  readonly footer?: any
  readonly closeLabel?: string | undefined
  readonly showClose?: boolean | undefined
  readonly closeOnEscape?: boolean | undefined
  readonly closeOnBackdrop?: boolean | undefined
  readonly lockScroll?: boolean | undefined
  /** CSS selector, within the panel, of the element to focus on open. */
  readonly initialFocus?: string | undefined
  readonly maxWidth?: number | undefined
  readonly maxHeight?: string | undefined
  readonly className?: string | undefined
}

/**
 * A dialog over a scrim: focus is trapped and returned, the page behind is
 * inert and does not scroll, and the panel springs in and fades out.
 */
export const Modal = <M>(h: Html.H<M>, options: ModalOptions<M>) => {
  const uid = h.id("ix-modal", options.key)
  const titleId = `${uid}-title`
  const descriptionId = `${uid}-description`
  const reduced = reducedMotion()
  const closeLabel = options.closeLabel ?? "Close dialog"
  const showClose = options.showClose ?? true
  const maxWidth = options.maxWidth ?? 440
  const maxHeight = options.maxHeight ?? "min(78vh, 620px)"
  const className = options.className ?? ""
  const first = closedStyle(reduced)
  return ModalState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open: options.open,
      closeOnEscape: options.closeOnEscape ?? true,
      closeOnBackdrop: options.closeOnBackdrop ?? true,
      lockScroll: options.lockScroll ?? true,
      initialFocus: options.initialFocus ?? ""
    },
    onEmit: { CloseRequested: () => options.onClose() },
    view: (parts: any) =>
      h.div.attr("class", "contents").children(
        parts.rendered
          ? parts.root(
            h.div
              .key("modal")
              .attr("class", "fixed inset-0 z-50 grid place-items-center p-4 sm:p-6")
              .popover("manual", true)
              .style(topLayerStyle({ padding: false }))
          ).children(
            h.div
              .attr("aria-hidden", "true")
              .attr("class", "absolute inset-0 bg-black/40")
              .style(first.backdrop),
            h.div
              .attr("role", "dialog")
              .attr("aria-modal", "true")
              .attr("aria-labelledby", titleId)
              .attr("aria-describedby", options.description ? descriptionId : undefined)
              .attr("tabindex", "-1")
              .attr(
                "class",
                `relative flex w-full flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-lg outline-none ${className}`
              )
              .style({ maxWidth: `${maxWidth}px`, maxHeight, ...first.panel })
              .children(
                h.div
                  .attr("class", "flex shrink-0 items-start gap-3 px-4 pb-3 pt-4")
                  .children(
                    h.div
                      .attr("class", "min-w-0 flex-1")
                      .children(
                        h.h2
                          .attr("id", titleId)
                          .attr("class", "text-[0.9375rem] font-medium tracking-[-0.01em] text-foreground")
                          .children(options.title),
                        options.description
                          ? h.p
                            .attr("id", descriptionId)
                            .attr("class", "mt-1 text-[0.7813rem] leading-relaxed text-muted-foreground")
                            .children(options.description)
                          : null
                      ),
                    showClose
                      ? parts.close(
                        h.button
                          .attr("type", "button")
                          .attr("aria-label", closeLabel)
                          .attr(
                            "class",
                            "-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground/70 outline-none transition-colors duration-fast hover:bg-muted hover:text-foreground focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                          )
                      ).children(
                        (h.svg as any)
                          .attrs({ width: "14", height: "14", viewBox: "0 0 256 256", fill: "none", "aria-hidden": "true" })
                          .children(
                            (h as any).line.attrs({
                              x1: "200",
                              y1: "56",
                              x2: "56",
                              y2: "200",
                              stroke: "currentColor",
                              "stroke-width": "16",
                              "stroke-linecap": "round"
                            }),
                            (h as any).line.attrs({
                              x1: "200",
                              y1: "200",
                              x2: "56",
                              y2: "56",
                              stroke: "currentColor",
                              "stroke-width": "16",
                              "stroke-linecap": "round"
                            })
                          )
                      )
                      : null
                  ),
                options.children
                  ? h.div
                    .attr("class", "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 text-[0.8125rem] leading-relaxed")
                    .children(options.children)
                  : null,
                options.footer
                  ? h.div
                    .attr("class", "flex shrink-0 items-center justify-end gap-2 border-t border-border px-4 py-3")
                    .children(options.footer)
                  : null
              )
          )
          : null
      )
  } as any)
}
