import { animate, frame, motionValue, type AnimationPlaybackControls } from "motion"
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { reducedMotion } from "@/lib/motion"
import {
  behavior,
  FOCUSABLE,
  freeze,
  hideTopLayer,
  inertOthers,
  lockScroll,
  showTopLayer,
  startPan,
  topLayerStyle,
  trapTab
} from "./_motion-overlay"

const DISCLOSE = { type: "spring", stiffness: 150, damping: 27, mass: 1 } as const

export type DrawerSide = "left" | "right"

const DrawerMessage = UiSchema.TaggedEnum({
  DragChanged: { dragging: Schema.Boolean },
  Closed: {}
})

export const DrawerEvents = UiSchema.TaggedEnum({
  OpenChanged: { open: Schema.Boolean }
})

/**
 * What `useDrawer` does besides render: the `x` motion value that the panel
 * and the scrim follow, the spring that drives it, `inert` on the closed
 * panel, focus in and back, scroll lock, `inert` on the rest of the page,
 * Escape and the Tab trap, and the drag from the header.
 *
 * It runs on the overlay root, whose children are the scrim and the panel.
 */
const DrawerEffects = behavior(
  "IxDrawerEffects",
  {
    open: Schema.Boolean,
    side: Schema.Literals(["left", "right"]),
    width: Schema.Number,
    dismissRatio: Schema.Number,
    modal: Schema.Boolean,
    reduced: Schema.Boolean
  },
  ({ node: shell, args, send }) => {
    const veil = shell.children[0] as HTMLElement
    const panel = shell.children[1] as HTMLElement
    const header = panel.firstElementChild as HTMLElement
    let current = args
    let live = args.open
    const sign = () => (current.side === "right" ? 1 : -1)
    const away = () => sign() * (current.width + 24)

    const x = motionValue(current.open ? 0 : away())
    x.on("change", (v: number) => {
      panel.style.transform = v === 0 ? "none" : `translateX(${v}px)`
      veil.style.opacity = String(1 - Math.min(1, Math.abs(v) / current.width))
    })

    const close = () => send(DrawerMessage.Closed())

    // The closed drawer stays in the page, off screen. It is hidden from the
    // page once it has settled there, as `display: none` would, and shown
    // again as it opens.
    let glideTo: AnimationPlaybackControls | undefined
    const glide = (to: number) => {
      glideTo?.stop()
      const mine = animate(x, to, {
        ...(current.reduced ? { duration: 0 } : DISCLOSE),
        onComplete: () => {
          if (glideTo === mine && !live) {
            shell.style.visibility = "hidden"
            hideTopLayer(shell)
          }
        }
      } as never)
      glideTo = mine
    }

    // --- drag ---
    let dragging = false
    let constrained = false
    let endPan: (() => void) | undefined
    const settleToBounds = () => {
      x.stop()
      animate(x, 0, {
        type: "inertia",
        velocity: 0,
        bounceStiffness: 200,
        bounceDamping: 40,
        timeConstant: 750,
        restDelta: 1,
        restSpeed: 10,
        min: 0,
        max: 0
      } as never)
    }
    const onHeaderDown = (event: PointerEvent) => {
      if (!live) return
      // The close button does not start a drag.
      if (event.target instanceof Element && event.target.closest("button") !== null && panel.contains(event.target)) return
      let origin = 0
      endPan?.()
      endPan = startPan(event, {
        onSessionStart: () => x.stop(),
        onStart: () => {
          constrained = true
          dragging = true
          origin = x.get()
          frame.update(() => send(DrawerMessage.DragChanged({ dragging: true })), false, true)
        },
        onMove: ({ offset }) => {
          let next = origin + offset.x
          // Constraints of 0 to 0, with no give toward the closed side and none
          // beyond the edge it docks to on the open side.
          const elastic = current.side === "right" ? { min: 0, max: 1 } : { min: 1, max: 0 }
          if (next < 0) next = next * elastic.min
          else if (next > 0) next = next * elastic.max
          x.set(next)
        },
        onSessionEnd: (info, started) => {
          if (!started || !dragging) return
          dragging = false
          settleToBounds()
          frame.postRender(() => {
            send(DrawerMessage.DragChanged({ dragging: false }))
            const travel = sign() * info.offset.x
            const speed = sign() * info.velocity.x
            if (travel > current.width * current.dismissRatio || speed > 520) {
              close()
              return
            }
            glide(0)
          })
        },
        resumeAnimation: () => {
          if (constrained) settleToBounds()
        }
      })
    }
    header.addEventListener("pointerdown", onHeaderDown)

    // --- keys ---
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        close()
        return
      }
      if (event.key !== "Tab") return
      trapTab(event, panel)
    }
    panel.addEventListener("keydown", onKeyDown)

    // --- effects with dependencies ---
    let returnTo: HTMLElement | null = null
    let undoScroll: (() => void) | undefined
    let undoInert: (() => void) | undefined
    const inertable = panel as HTMLElement & { inert?: boolean }

    const run = (prev: typeof args | undefined, next: typeof args) => {
      const moves = prev === undefined || prev.open !== next.open || prev.side !== next.side ||
        prev.width !== next.width || prev.reduced !== next.reduced
      const openChanged = prev === undefined || prev.open !== next.open
      const modalChanged = prev === undefined || prev.modal !== next.modal || prev.open !== next.open
      // Cleanups first, then the new effects, as React runs them.
      if (moves) glideTo?.stop()
      if (openChanged) inertable.inert = false
      if (modalChanged) {
        undoScroll?.()
        undoScroll = undefined
        undoInert?.()
        undoInert = undefined
      }
      current = next
      live = next.open
      if (moves) {
        if (next.open) {
          shell.style.visibility = ""
          showTopLayer(shell)
        }
        glide(next.open ? 0 : away())
      }
      if (openChanged) {
        inertable.inert = !next.open
        if (next.open) {
          const active = document.activeElement
          returnTo = active instanceof HTMLElement ? active : null
          const first = panel.querySelector<HTMLElement>(FOCUSABLE)
          ;(first ?? panel).focus({ preventScroll: true })
        } else if (prev !== undefined) {
          const target = returnTo
          returnTo = null
          if (target !== null && target.isConnected) target.focus({ preventScroll: true })
        }
      }
      if (modalChanged && next.modal && next.open) {
        undoScroll = lockScroll()
        undoInert = inertOthers(shell)
      }
    }
    // The first run has no previous args; a drawer that starts closed does not
    // return focus.
    run(undefined, args)

    const cleanup = (() => {
      endPan?.()
      header.removeEventListener("pointerdown", onHeaderDown)
      panel.removeEventListener("keydown", onKeyDown)
      glideTo?.stop()
      x.stop()
      inertable.inert = false
      undoScroll?.()
      undoInert?.()
    }) as (() => void) & { update?: (next: typeof args) => void }
    let last = args
    cleanup.update = (next) => {
      const previous = last
      last = next
      run(previous, next)
    }
    return cleanup
  },
  { restart: "update" }
)

const DrawerState = Html.component({
  name: "IxDrawer",
  props: Schema.Struct({
    open: Schema.Boolean,
    side: Schema.Literals(["left", "right"]),
    width: Schema.Number,
    modal: Schema.Boolean,
    dismissOnScrimClick: Schema.Boolean
  }),
  model: Schema.Struct({ dragging: Schema.Boolean }),
  message: DrawerMessage,
  events: DrawerEvents
}).make({
  init: () => ({ dragging: false }),
  update: {
    DragChanged: ($, { dragging }) => $.evolve({ dragging }),
    Closed: ($) => $.emit(DrawerEvents.OpenChanged({ open: false }))
  },
  parts: (p, model) => ({
    dragging: model.dragging,
    root: p.part((b: any) =>
      b.onMount(
        DrawerEffects({
          open: p.props.open,
          side: p.props.side,
          width: p.props.width,
          dismissRatio: 0.38,
          modal: p.props.modal,
          reduced: reducedMotion()
        }).pipe(Mount.map((message: unknown) => message))
      )
    ),
    veil: p.part((b: any) => (p.props.dismissOnScrimClick ? b.on("click", DrawerMessage.Closed()) : b)),
    close: p.part((b: any) => b.on("click", DrawerMessage.Closed()))
  })
})

export interface DrawerOptions<M> {
  /** Tells two drawers in one view apart. */
  readonly key?: string | undefined
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => M | undefined
  readonly title: string
  readonly children?: any
  readonly description?: string | undefined
  readonly footer?: any
  readonly side?: DrawerSide | undefined
  readonly width?: number | undefined
  readonly container?: "viewport" | "parent" | undefined
  readonly closeLabel?: string | undefined
  readonly dismissOnScrimClick?: boolean | undefined
  readonly className?: string | undefined
}

/**
 * A panel that slides in from a side, with a scrim, a focus trap, a drag
 * handle on its header, and the page behind it inert.
 */
export const Drawer = <M>(h: Html.H<M>, options: DrawerOptions<M>) => {
  const uid = h.id("ix-drawer", options.key)
  const titleId = `${uid}-title`
  const hintId = `${uid}-hint`
  const side = options.side ?? "right"
  const width = options.width ?? 320
  const container = options.container ?? "viewport"
  const closeLabel = options.closeLabel ?? "Close panel"
  const className = options.className ?? ""
  const open = options.open
  const edge = side === "right" ? "right-0 rounded-l-xl border-l" : "left-0 rounded-r-xl border-r"
  const away = (side === "right" ? 1 : -1) * (width + 24)
  return DrawerState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      open,
      side,
      width,
      modal: container === "viewport",
      dismissOnScrimClick: options.dismissOnScrimClick ?? true
    },
    onEmit: { OpenChanged: ({ open: next }: { open: boolean }) => options.onOpenChange(next) },
    view: (parts: any) => {
      const dragging: boolean = parts.dragging
      return parts.root(
        h.div
          .attr(
            "class",
            `${container === "viewport" ? "fixed" : "absolute"} inset-0 z-50 overflow-hidden ${
              open ? "" : "pointer-events-none"
            }`
          )
          .style({
            ...(container === "viewport" ? topLayerStyle() : {}),
            ...freeze(uid, "root", () => (open ? {} : { visibility: "hidden" }))
          })
          .attr("popover", container === "viewport" ? "manual" : undefined)
      ).children(
        parts.veil(
          h.div
            .attr("aria-hidden", "true")
            .attr("class", "absolute inset-0 bg-black/25")
            .style(freeze(uid, "veil", () => ({ opacity: open ? "1" : "0" })))
        ),
        h.div
          .attr("tabindex", "-1")
          .attr("role", "dialog")
          .attr("aria-modal", `${container === "viewport"}`)
          .attr("aria-labelledby", titleId)
          .attr("aria-describedby", hintId)
          .attr(
            "class",
            `absolute inset-y-0 flex flex-col border-border bg-card text-card-foreground shadow-lg outline-none ${edge} ${
              dragging ? "select-none" : ""
            } ${className}`
          )
          .style({
            width: `${width}px`,
            maxWidth: "calc(100% - 40px)",
            touchAction: "pan-y",
            ...freeze(uid, "panel", () => ({ transform: open ? "none" : `translateX(${away}px)` }))
          })
          .children(
            h.header
              .attr(
                "class",
                `flex select-none items-start gap-3 border-b border-border px-4 py-3 ${
                  dragging ? "cursor-grabbing" : "cursor-grab"
                }`
              )
              .children(
                h.div
                  .attr("class", "min-w-0 flex-1")
                  .children(
                    h.h2
                      .attr("id", titleId)
                      .attr("class", "truncate text-[0.8125rem] font-medium text-foreground")
                      .children(options.title),
                    options.description
                      ? h.p
                        .attr("class", "mt-0.5 truncate text-[0.7813rem] text-muted-foreground")
                        .children(options.description)
                      : null
                  ),
                parts.close(
                  h.button
                    .attr("type", "button")
                    .attr("aria-label", closeLabel)
                    .attr(
                      "class",
                      "-mr-1 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground/70 outline-none transition-colors duration-fast hover:bg-muted hover:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0"
                    )
                ).children(
                  (h.svg as any)
                    .attrs({ width: "13", height: "13", viewBox: "0 0 256 256", fill: "none", "aria-hidden": "true" })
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
              ),
            h.div
              .attr("class", "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3")
              .children((options.children ?? null) as any),
            options.footer
              ? h.div.attr("class", "border-t border-border px-4 py-3").children(options.footer as any)
              : null,
            h.span
              .attr("id", hintId)
              .attr("class", "sr-only")
              .children("Press Escape to close this panel, or drag its handle toward the edge.")
          )
      )
    }
  } as any)
}
