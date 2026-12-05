import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Dialog as KitDialog, DialogModal } from "effect/ui/kit"

import { cn } from "@/lib/utils"
import { OverlayMessage, RadixFocus, openState, stateAttrs } from "./_overlay"

// -----------------------------------------------------------------------------
// vaul, without React
// -----------------------------------------------------------------------------
//
// shadcn's drawer is vaul 1.1.2 over Radix's `Dialog`. The kit has a `Drawer`
// of its own, but it swipes by other rules, so this follows vaul: the same CSS
// and `data-vaul-*` attributes, and a mount that ports vaul's pointer handling:
//
// - The enter and exit are vaul's CSS animations (`slideFromBottom` ...,
//   0.5s `cubic-bezier(0.32, 0.72, 0, 1)`), written to `<head>` once.
// - A press on the content starts a drag in `direction`. It moves the drawer
//   with the pointer (dampened against the open direction), fades the
//   overlay, and on release closes it past `closeThreshold` (0.25) of its
//   size or faster than 0.4 px/ms, and springs back otherwise. Content
//   scrolled away from its top is not dragged; `data-vaul-no-drag` opts out.
// - `snapPoints` (fractions of the window or pixel strings), `fadeFromIndex`,
//   `activeSnapPoint` (controlled) with `onSnapPointChange`, and
//   `snapToSequentialPoint`: the drag, release and cycling rules of vaul's
//   `useSnapPoints`.
// - `handleOnly` and `parts.handle()` (vaul's `Drawer.Handle`): the handle
//   alone starts the drag, and a click on it cycles the snap points.
// - Nested drawers (`parts.nested`): the parent scales back as the nested one
//   opens, follows its drag, and comes back as it closes.
// - `shouldScaleBackground` scales a `[data-vaul-drawer-wrapper]` while open.
// - `dismissible: false` refuses Escape, outside press and `DrawerClose`.
// - `autoFocus` is off, as vaul's: focus stays on the trigger.
//
// A close that vaul makes itself (a drag, the handle) goes through the
// wrapper's `host` channel (`HostClose`), the way vaul's `setIsOpen(false)`
// is not a Radix `onOpenChange`. Not ported: the mobile keyboard logic
// (`repositionInputs`, the visual viewport), `fixed`, `container`,
// `disablePreventScroll` and the iOS touch quirks.

const transition = "transform 0.5s cubic-bezier(0.32, 0.72, 0, 1)"
const ease = "cubic-bezier(0.32, 0.72, 0, 1)"
const VELOCITY_THRESHOLD = 0.4
const BORDER_RADIUS = 8
const WINDOW_TOP_OFFSET = 26
const DRAG_CLASS = "vaul-dragging"

const vaulCss =
  "[data-vaul-drawer]{touch-action:none;will-change:transform;transition:transform .5s cubic-bezier(.32, .72, 0, 1);animation-duration:.5s;animation-timing-function:cubic-bezier(0.32,0.72,0,1)}[data-vaul-drawer][data-vaul-snap-points=false][data-vaul-drawer-direction=bottom][data-state=open]{animation-name:slideFromBottom}[data-vaul-drawer][data-vaul-snap-points=false][data-vaul-drawer-direction=bottom][data-state=closed]{animation-name:slideToBottom}[data-vaul-drawer][data-vaul-snap-points=false][data-vaul-drawer-direction=top][data-state=open]{animation-name:slideFromTop}[data-vaul-drawer][data-vaul-snap-points=false][data-vaul-drawer-direction=top][data-state=closed]{animation-name:slideToTop}[data-vaul-drawer][data-vaul-snap-points=false][data-vaul-drawer-direction=left][data-state=open]{animation-name:slideFromLeft}[data-vaul-drawer][data-vaul-snap-points=false][data-vaul-drawer-direction=left][data-state=closed]{animation-name:slideToLeft}[data-vaul-drawer][data-vaul-snap-points=false][data-vaul-drawer-direction=right][data-state=open]{animation-name:slideFromRight}[data-vaul-drawer][data-vaul-snap-points=false][data-vaul-drawer-direction=right][data-state=closed]{animation-name:slideToRight}[data-vaul-drawer][data-vaul-snap-points=true][data-vaul-drawer-direction=bottom]{transform:translate3d(0,var(--initial-transform,100%),0)}[data-vaul-drawer][data-vaul-snap-points=true][data-vaul-drawer-direction=top]{transform:translate3d(0,calc(var(--initial-transform,100%) * -1),0)}[data-vaul-drawer][data-vaul-snap-points=true][data-vaul-drawer-direction=left]{transform:translate3d(calc(var(--initial-transform,100%) * -1),0,0)}[data-vaul-drawer][data-vaul-snap-points=true][data-vaul-drawer-direction=right]{transform:translate3d(var(--initial-transform,100%),0,0)}[data-vaul-drawer][data-vaul-delayed-snap-points=true][data-vaul-drawer-direction=top]{transform:translate3d(0,var(--snap-point-height,0),0)}[data-vaul-drawer][data-vaul-delayed-snap-points=true][data-vaul-drawer-direction=bottom]{transform:translate3d(0,var(--snap-point-height,0),0)}[data-vaul-drawer][data-vaul-delayed-snap-points=true][data-vaul-drawer-direction=left]{transform:translate3d(var(--snap-point-height,0),0,0)}[data-vaul-drawer][data-vaul-delayed-snap-points=true][data-vaul-drawer-direction=right]{transform:translate3d(var(--snap-point-height,0),0,0)}[data-vaul-overlay][data-vaul-snap-points=false]{animation-duration:.5s;animation-timing-function:cubic-bezier(0.32,0.72,0,1)}[data-vaul-overlay][data-vaul-snap-points=false][data-state=open]{animation-name:fadeIn}[data-vaul-overlay][data-state=closed]{animation-name:fadeOut}[data-vaul-animate=false]{animation:none!important}[data-vaul-overlay][data-vaul-snap-points=true]{opacity:0;transition:opacity .5s cubic-bezier(.32, .72, 0, 1)}[data-vaul-overlay][data-vaul-snap-points=true]{opacity:1}[data-vaul-drawer]:not([data-vaul-custom-container=true])::after{content:'';position:absolute;background:inherit;background-color:inherit}[data-vaul-drawer][data-vaul-drawer-direction=top]::after{top:initial;bottom:100%;left:0;right:0;height:200%}[data-vaul-drawer][data-vaul-drawer-direction=bottom]::after{top:100%;bottom:initial;left:0;right:0;height:200%}[data-vaul-drawer][data-vaul-drawer-direction=left]::after{left:initial;right:100%;top:0;bottom:0;width:200%}[data-vaul-drawer][data-vaul-drawer-direction=right]::after{left:100%;right:initial;top:0;bottom:0;width:200%}[data-vaul-overlay][data-vaul-snap-points=true]:not([data-vaul-snap-points-overlay=true]):not(\n[data-state=closed]\n){opacity:0}[data-vaul-overlay][data-vaul-snap-points-overlay=true]{opacity:1}[data-vaul-handle]{display:block;position:relative;opacity:.7;background:#e2e2e4;margin-left:auto;margin-right:auto;height:5px;width:32px;border-radius:1rem;touch-action:pan-y}[data-vaul-handle]:active,[data-vaul-handle]:hover{opacity:1}[data-vaul-handle-hitarea]{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max(100%,2.75rem);height:max(100%,2.75rem);touch-action:inherit}@media (hover:hover) and (pointer:fine){[data-vaul-drawer]{user-select:none}}@media (pointer:fine){[data-vaul-handle-hitarea]:{width:100%;height:100%}}@keyframes fadeIn{from{opacity:0}to{opacity:1}}@keyframes fadeOut{to{opacity:0}}@keyframes slideFromBottom{from{transform:translate3d(0,var(--initial-transform,100%),0)}to{transform:translate3d(0,0,0)}}@keyframes slideToBottom{to{transform:translate3d(0,var(--initial-transform,100%),0)}}@keyframes slideFromTop{from{transform:translate3d(0,calc(var(--initial-transform,100%) * -1),0)}to{transform:translate3d(0,0,0)}}@keyframes slideToTop{to{transform:translate3d(0,calc(var(--initial-transform,100%) * -1),0)}}@keyframes slideFromLeft{from{transform:translate3d(calc(var(--initial-transform,100%) * -1),0,0)}to{transform:translate3d(0,0,0)}}@keyframes slideToLeft{to{transform:translate3d(calc(var(--initial-transform,100%) * -1),0,0)}}@keyframes slideFromRight{from{transform:translate3d(var(--initial-transform,100%),0,0)}to{transform:translate3d(0,0,0)}}@keyframes slideToRight{to{transform:translate3d(var(--initial-transform,100%),0,0)}}"

// vaul writes this at import time; so does this module, once.
const styleId = "vaul-style"
if (typeof document !== "undefined" && document.getElementById(styleId) === null) {
  const style = document.createElement("style")
  style.id = styleId
  style.textContent = vaulCss
  document.head.append(style)
}

type Direction = "top" | "bottom" | "left" | "right"

const isVertical = (direction: string) => direction === "top" || direction === "bottom"

const getTranslate = (element: HTMLElement, direction: string): number | null => {
  const style = getComputedStyle(element)
  const value = style.transform
  let match = value.match(/^matrix3d\((.+)\)$/)
  if (match) return Number.parseFloat(match[1]!.split(", ")[isVertical(direction) ? 13 : 12]!)
  match = value.match(/^matrix\((.+)\)$/)
  return match ? Number.parseFloat(match[1]!.split(", ")[isVertical(direction) ? 5 : 4]!) : null
}

const dampenValue = (v: number) => 8 * (Math.log(v + 1) - 2)

const assign = (element: HTMLElement | null, styles: Partial<CSSStyleDeclaration>) => {
  if (element === null) return () => {}
  const previous = element.style.cssText
  Object.assign(element.style, styles)
  return () => {
    element.style.cssText = previous
  }
}

const set = (element: HTMLElement | null, styles: Record<string, string>) => {
  if (element === null) return
  for (const [key, value] of Object.entries(styles)) (element.style as any)[key] = value
}

/** vaul's snap point: a fraction of the container (`0.5`) or a pixel string (`"355px"`). */
export type DrawerSnapPoint = number | string

interface SnapSpec {
  readonly points: ReadonlyArray<DrawerSnapPoint> | null
  /** `activeSnapPoint` was given: the prop owns the state. */
  readonly controlled: boolean
  readonly active: DrawerSnapPoint | null
  /** `fadeFromIndex` as given; absent means vaul's default, the last snap point. */
  readonly fade: number | null
  readonly sequential: boolean
}

/** What a nested drawer asks of its parent (`onNestedOpenChange`, `onNestedDrag`, `onNestedRelease`). */
interface NestedHandlers {
  readonly onNestedOpenChange: (open: boolean) => void
  readonly onNestedDrag: (percentageDragged: number) => void
  readonly onNestedRelease: (open: boolean) => void
}

const parents = new Map<string, NestedHandlers>()

const NESTED_DISPLACEMENT = 16
const LONG_HANDLE_PRESS_TIMEOUT = 250
const DOUBLE_TAP_TIMEOUT = 120
const CLOSE_RESET_TIMEOUT = 500

const VaulDrawer = Mount.makeStream(
  "VaulDrawer",
  {
    args: {
      uid: Schema.String,
      open: Schema.Boolean,
      direction: Schema.String,
      dismissible: Schema.Boolean,
      closeThreshold: Schema.Number,
      scrollLockTimeout: Schema.Number,
      shouldScaleBackground: Schema.Boolean,
      setBackgroundColorOnScale: Schema.Boolean,
      noBodyStyles: Schema.Boolean,
      animate: Schema.Boolean,
      handleOnly: Schema.Boolean,
      /** The `id` of the drawer this one is nested in (`Drawer.NestedRoot`). */
      parent: Schema.NullOr(Schema.String),
      /** `SnapSpec` as JSON. */
      snap: Schema.String
    }
  },
  (node: unknown, args, changes) =>
    Stream.callback<OverlayMessage>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        // Mounted on the portal (the popup carries `RadixFocus`, and an element
        // takes one mount): the drawer and the overlay are its children.
        const portal = node
        const drawer = portal.querySelector<HTMLElement>(":scope > [data-vaul-drawer]")
        if (drawer === null) return
        const send = (message: OverlayMessage) => Queue.offerUnsafe(queue, message)
        const notify = (name: string, value: unknown) => send(OverlayMessage.HostNotified({ name, value }))
        const document = drawer.ownerDocument
        let current = args
        let snapSpec = JSON.parse(args.snap) as SnapSpec
        const direction = () => current.direction
        const overlay = () => portal.querySelector<HTMLElement>(":scope > [data-vaul-overlay]")
        const cleanups: Array<() => void> = []
        const listen = <E extends Event>(target: EventTarget, type: string, handler: (event: E) => void) => {
          target.addEventListener(type, handler as EventListener)
          cleanups.push(() => target.removeEventListener(type, handler as EventListener))
        }
        const timers = new Set<number>()
        const later = (callback: () => void, ms: number) => {
          const id = window.setTimeout(() => {
            timers.delete(id)
            callback()
          }, ms)
          timers.add(id)
          return id
        }
        const parent = () => (current.parent === null ? undefined : parents.get(current.parent))

        // vaul's overlay and content carry `pointer-events: auto` inline, to
        // stay reachable while Radix sets `none` on the body.
        drawer.style.pointerEvents = "auto"
        const initialOverlay = overlay()
        if (initialOverlay !== null) initialOverlay.style.pointerEvents = "auto"
        if (!current.animate) {
          // `defaultOpen`: no enter animation, then animations from the next frame.
          const frame = requestAnimationFrame(() => {
            drawer.setAttribute("data-vaul-animate", "true")
            overlay()?.setAttribute("data-vaul-animate", "true")
          })
          cleanups.push(() => cancelAnimationFrame(frame))
        }

        // --- state, as vaul's refs ------------------------------------------
        let isDragging = false
        let isAllowedToDrag = false
        let pointerStart = 0
        let pointerStartXY: { x: number; y: number } | null = null
        let wasBeyondThePoint = false
        let lastKnownPointer: PointerEvent | null = null
        let dragStartTime: number | null = null
        let openTime: number | null = null
        let lastTimeDragPrevented: number | null = null
        let drawerHeight = 0
        let drawerWidth = 0
        let closeHandled = false

        const getScale = () => (window.innerWidth - WINDOW_TOP_OFFSET) / window.innerWidth
        const findWrapper = () => document.querySelector<HTMLElement>("[data-vaul-drawer-wrapper]")

        // --- snap points (`useSnapPoints`) ------------------------------------
        let activeUncontrolled: DrawerSnapPoint | undefined = snapSpec.points?.[0]
        const points = () => snapSpec.points
        const activeSnapPoint = (): DrawerSnapPoint | null | undefined =>
          snapSpec.controlled ? snapSpec.active : activeUncontrolled
        const fadeFromIndex = (): number | undefined =>
          snapSpec.fade !== null ? snapSpec.fade : points() ? points()!.length - 1 : undefined
        const activeSnapPointIndex = (): number | null => points()?.findIndex((point) => point === activeSnapPoint()) ?? null
        const shouldFade = (): boolean => {
          const list = points()
          const fade = fadeFromIndex()
          return (list !== null && list.length > 0 && (fade !== undefined && (fade || fade === 0)) && !Number.isNaN(fade) &&
            list[fade] === activeSnapPoint()) || list === null
        }
        const isLastSnapPoint = (): boolean => {
          const list = points()
          return activeSnapPoint() === (list === null ? undefined : list[list.length - 1])
        }
        const computeOffsets = (): Array<number> => {
          const list = points()
          if (list === null) return []
          const containerSize = { width: window.innerWidth, height: window.innerHeight }
          return list.map((point) => {
            const isPx = typeof point === "string"
            const asNumber = isPx ? Number.parseInt(point, 10) : 0
            if (isVertical(direction())) {
              const height = isPx ? asNumber : point * containerSize.height
              return direction() === "bottom" ? containerSize.height - height : -containerSize.height + height
            }
            const width = isPx ? asNumber : (point as number) * containerSize.width
            return direction() === "right" ? containerSize.width - width : -containerSize.width + width
          })
        }
        let offsets = computeOffsets()

        const setActiveSnapPoint = (next: DrawerSnapPoint | undefined) => {
          if (snapSpec.controlled) {
            if (next !== snapSpec.active) notify("snap", next ?? null)
          } else if (next !== activeUncontrolled) {
            activeUncontrolled = next
            notify("snap", next ?? null)
          }
        }
        const onSnapPointChange = (index: number | null) => {
          if (points() !== null && index === offsets.length - 1) openTime = Date.now()
        }
        const writeSnapAttributes = () => {
          // Content: `style={{ '--snap-point-height': ..., ...style }}` when there are snap points.
          if (offsets.length > 0) {
            drawer.style.setProperty("--snap-point-height", `${offsets[activeSnapPointIndex() ?? 0]}px`)
          }
          // Overlay: `data-vaul-snap-points-overlay` is `isOpen && shouldFade`. Without
          // snap points the view writes it.
          if (points() !== null) {
            overlay()?.setAttribute("data-vaul-snap-points-overlay", current.open && shouldFade() ? "true" : "false")
          }
        }
        const snapToPoint = (dimension: number) => {
          const found = offsets.findIndex((dim) => dim === dimension)
          const newIndex = found
          onSnapPointChange(newIndex)
          set(drawer, {
            transition: transition,
            transform: isVertical(direction()) ? `translate3d(0, ${dimension}px, 0)` : `translate3d(${dimension}px, 0, 0)`
          })
          const fade = fadeFromIndex()
          if (
            offsets.length > 0 && newIndex !== offsets.length - 1 && fade !== undefined && newIndex !== fade &&
            newIndex < fade
          ) {
            set(overlay(), { transition: `opacity 0.5s ${ease}`, opacity: "0" })
          } else {
            set(overlay(), { transition: `opacity 0.5s ${ease}`, opacity: "1" })
          }
          setActiveSnapPoint(points()?.[Math.max(newIndex, 0)])
          writeSnapAttributes()
        }
        /** vaul's effect: snap to the active (or controlled) point whenever it, the points or the offsets change. */
        const snapToActive = () => {
          const active = activeSnapPoint()
          const prop = snapSpec.controlled ? snapSpec.active : undefined
          if (active || prop) {
            const newIndex = points()?.findIndex((point) => point === prop || point === active) ?? -1
            if (newIndex !== -1 && typeof offsets[newIndex] === "number") snapToPoint(offsets[newIndex]!)
          }
        }
        const onReleaseSnapPoints = (options: { draggedDistance: number; velocity: number }) => {
          const fade = fadeFromIndex()
          if (fade === undefined) return
          const { draggedDistance, velocity } = options
          const dir = direction()
          const currentPosition = dir === "bottom" || dir === "right"
            ? (offsets[activeSnapPointIndex() ?? -1] ?? 0) - draggedDistance
            : (offsets[activeSnapPointIndex() ?? -1] ?? 0) + draggedDistance
          const isOverlaySnapPoint = activeSnapPointIndex() === fade - 1
          const isFirst = activeSnapPointIndex() === 0
          const hasDraggedUp = draggedDistance > 0
          if (isOverlaySnapPoint) set(overlay(), { transition: `opacity 0.5s ${ease}` })
          if (!snapSpec.sequential && velocity > 2 && !hasDraggedUp) {
            if (current.dismissible) closeDrawer()
            else snapToPoint(offsets[0]!)
            return
          }
          if (!snapSpec.sequential && velocity > 2 && hasDraggedUp && points() !== null) {
            snapToPoint(offsets[points()!.length - 1]!)
            return
          }
          // The closest snap point to the current position.
          const closestSnapPoint = offsets.reduce((prev, curr) =>
            Math.abs(curr - currentPosition) < Math.abs(prev - currentPosition) ? curr : prev
          )
          const dim = isVertical(dir) ? window.innerHeight : window.innerWidth
          if (velocity > VELOCITY_THRESHOLD && Math.abs(draggedDistance) < dim * 0.4) {
            const dragDirection = hasDraggedUp ? 1 : -1
            // Swiping up on the last snap point does nothing.
            if (dragDirection > 0 && isLastSnapPoint() && points() !== null) {
              snapToPoint(offsets[points()!.length - 1]!)
              return
            }
            if (isFirst && dragDirection < 0 && current.dismissible) closeDrawer()
            const index = activeSnapPointIndex()
            if (index === null) return
            snapToPoint(offsets[index + dragDirection]!)
            return
          }
          snapToPoint(closestSnapPoint)
        }
        const onDragSnapPoints = (draggedDistance: number) => {
          const index = activeSnapPointIndex()
          const activeOffset = index === null ? null : offsets[index]
          if (activeOffset === null || activeOffset === undefined) return
          const dir = direction()
          const newValue = dir === "bottom" || dir === "right" ? activeOffset - draggedDistance : activeOffset + draggedDistance
          const last = offsets[offsets.length - 1]!
          // Not past the last (biggest) snap point.
          if ((dir === "bottom" || dir === "right") && newValue < last) return
          if ((dir === "top" || dir === "left") && newValue > last) return
          set(drawer, {
            transform: isVertical(dir) ? `translate3d(0, ${newValue}px, 0)` : `translate3d(${newValue}px, 0, 0)`
          })
        }
        const getSnapPointsPercentageDragged = (absDraggedDistance: number, isDraggingDown: boolean): number | null => {
          const index = activeSnapPointIndex()
          const fade = fadeFromIndex()
          if (points() === null || typeof index !== "number" || fade === undefined) return null
          // Dragging to a snap point that is supposed to have an overlay.
          const isOverlaySnapPoint = index === fade - 1
          const isOverlaySnapPointOrHigher = index >= fade
          if (isOverlaySnapPointOrHigher && isDraggingDown) return 0
          // Dragging away from the overlay snap point: no animation, but use this one.
          if (isOverlaySnapPoint && !isDraggingDown) return 1
          if (!shouldFade() && !isOverlaySnapPoint) return null
          const targetIndex = isOverlaySnapPoint ? index + 1 : index - 1
          const distance = isOverlaySnapPoint
            ? offsets[targetIndex]! - offsets[targetIndex - 1]!
            : offsets[targetIndex + 1]! - offsets[targetIndex]!
          const percentageDragged = absDraggedDistance / Math.abs(distance)
          return isOverlaySnapPoint ? 1 - percentageDragged : percentageDragged
        }

        // --- close, as vaul's `closeDrawer` -----------------------------------
        /**
         * `closeDrawer(fromWithin)`: from a drag or the handle (`fromWithin` false) it closes the
         * drawer; Radix's own close (Escape, outside press, `Close`) arrives already closed.
         */
        const closeDrawer = (fromWithin = false) => {
          cancelDrag()
          closeHandled = true
          // `onClose`: a nested drawer lets its parent come back.
          parent()?.onNestedOpenChange(false)
          if (!fromWithin) send(OverlayMessage.HostClose({ reason: "drag" }))
          later(() => {
            const list = points()
            if (list !== null) {
              setActiveSnapPoint(list[0])
              snapToActive()
            }
          }, CLOSE_RESET_TIMEOUT)
        }
        const cancelDrag = () => {
          if (!isDragging) return
          drawer.classList.remove(DRAG_CLASS)
          isAllowedToDrag = false
          isDragging = false
        }

        const resetDrawer = () => {
          const wrapper = findWrapper()
          const currentSwipeAmount = getTranslate(drawer, direction())
          set(drawer, { transform: "translate3d(0, 0, 0)", transition })
          set(overlay(), { transition: `opacity 0.5s ${ease}`, opacity: "1" })
          if (current.shouldScaleBackground && currentSwipeAmount && currentSwipeAmount > 0 && current.open) {
            const vertical = isVertical(direction())
            set(wrapper, {
              borderRadius: `${BORDER_RADIUS}px`,
              overflow: "hidden",
              transform: vertical
                ? `scale(${getScale()}) translate3d(0, calc(env(safe-area-inset-top) + 14px), 0)`
                : `scale(${getScale()}) translate3d(calc(env(safe-area-inset-top) + 14px), 0, 0)`,
              transformOrigin: vertical ? "top" : "left",
              transitionProperty: "transform, border-radius",
              transitionDuration: "0.5s",
              transitionTimingFunction: ease
            })
          }
        }

        const shouldDrag = (target: EventTarget | null, isDraggingInDirection: boolean): boolean => {
          let element = target as HTMLElement | null
          if (element === null) return false
          const highlightedText = window.getSelection()?.toString()
          const swipeAmount = getTranslate(drawer, direction())
          const date = Date.now()
          if (element.tagName === "SELECT") return false
          if (element.hasAttribute("data-vaul-no-drag") || element.closest("[data-vaul-no-drag]")) return false
          if (direction() === "right" || direction() === "left") return true
          // Allow scrolling when animating.
          if (openTime !== null && date - openTime < 500) return false
          if (swipeAmount !== null) {
            if (direction() === "bottom" ? swipeAmount > 0 : swipeAmount < 0) return true
          }
          if (highlightedText && highlightedText.length > 0) return false
          // Disallow dragging if the drawer was scrolled within `scrollLockTimeout`.
          if (
            lastTimeDragPrevented !== null && date - lastTimeDragPrevented < current.scrollLockTimeout &&
            swipeAmount === 0
          ) {
            lastTimeDragPrevented = date
            return false
          }
          if (isDraggingInDirection) {
            lastTimeDragPrevented = date
            return false
          }
          while (element) {
            if (element.scrollHeight > element.clientHeight) {
              if (element.scrollTop !== 0) {
                lastTimeDragPrevented = Date.now()
                return false
              }
              if (element.getAttribute("role") === "dialog") return true
            }
            element = element.parentNode as HTMLElement | null
          }
          return true
        }

        const onPress = (event: PointerEvent) => {
          if (!current.dismissible && points() === null) return
          if (!drawer.contains(event.target as Node)) return
          const rect = drawer.getBoundingClientRect()
          drawerHeight = rect.height || 0
          drawerWidth = rect.width || 0
          isDragging = true
          dragStartTime = Date.now()
          // Keep the pointer even when it leaves the drawer.
          ;(event.target as Element).setPointerCapture(event.pointerId)
          pointerStart = isVertical(direction()) ? event.pageY : event.pageX
        }

        const onDrag = (event: PointerEvent) => {
          if (!isDragging) return
          const dir = direction()
          const vertical = isVertical(dir)
          const directionMultiplier = dir === "bottom" || dir === "right" ? 1 : -1
          const draggedDistance = (pointerStart - (vertical ? event.pageY : event.pageX)) * directionMultiplier
          const isDraggingInDirection = draggedDistance > 0
          const snapPoints = points() !== null
          // No dragging in the close direction when the drawer cannot be dismissed.
          const noCloseSnapPointsPreCondition = snapPoints && !current.dismissible && !isDraggingInDirection
          if (noCloseSnapPointsPreCondition && activeSnapPointIndex() === 0) return
          const absDraggedDistance = Math.abs(draggedDistance)
          const wrapper = findWrapper()
          const dimension = dir === "bottom" || dir === "top" ? drawerHeight : drawerWidth
          // The share dragged, where 1 is the closed position.
          let percentageDragged = absDraggedDistance / dimension
          const snapPointPercentageDragged = getSnapPointsPercentageDragged(absDraggedDistance, isDraggingInDirection)
          if (snapPointPercentageDragged !== null) percentageDragged = snapPointPercentageDragged
          // No close dragging beyond the smallest snap point.
          if (noCloseSnapPointsPreCondition && percentageDragged >= 1) return
          if (!isAllowedToDrag && !shouldDrag(event.target, isDraggingInDirection)) return
          drawer.classList.add(DRAG_CLASS)
          isAllowedToDrag = true
          set(drawer, { transition: "none" })
          set(overlay(), { transition: "none" })
          if (snapPoints) onDragSnapPoints(draggedDistance)
          // Against the close direction without snap points: dampened.
          if (isDraggingInDirection && !snapPoints) {
            const dampened = dampenValue(draggedDistance)
            const translate = Math.min(dampened * -1, 0) * directionMultiplier
            set(drawer, {
              transform: vertical ? `translate3d(0, ${translate}px, 0)` : `translate3d(${translate}px, 0, 0)`
            })
            return
          }
          const opacityValue = 1 - percentageDragged
          const fade = fadeFromIndex()
          if (shouldFade() || (fade && activeSnapPointIndex() === fade - 1)) {
            // `onDragProp`: a nested drawer's parent follows.
            parent()?.onNestedDrag(percentageDragged)
            set(overlay(), { opacity: `${opacityValue}`, transition: "none" })
          }
          if (wrapper !== null && overlay() !== null && current.shouldScaleBackground) {
            const scaleValue = Math.min(getScale() + percentageDragged * (1 - getScale()), 1)
            const borderRadiusValue = 8 - percentageDragged * 8
            const translate = Math.max(0, 14 - percentageDragged * 14)
            set(wrapper, {
              borderRadius: `${borderRadiusValue}px`,
              transform: vertical
                ? `scale(${scaleValue}) translate3d(0, ${translate}px, 0)`
                : `scale(${scaleValue}) translate3d(${translate}px, 0, 0)`,
              transition: "none"
            })
          }
          if (!snapPoints) {
            const translate = absDraggedDistance * directionMultiplier
            set(drawer, {
              transform: vertical ? `translate3d(0, ${translate}px, 0)` : `translate3d(${translate}px, 0, 0)`
            })
          }
        }

        const onRelease = (event: Event | null) => {
          if (!isDragging) return
          drawer.classList.remove(DRAG_CLASS)
          isAllowedToDrag = false
          isDragging = false
          const dir = direction()
          const swipeAmount = getTranslate(drawer, dir)
          if (!event || !shouldDrag(event.target, false) || !swipeAmount || Number.isNaN(swipeAmount)) return
          if (dragStartTime === null) return
          const timeTaken = Date.now() - dragStartTime
          const pointer = event as PointerEvent
          const distMoved = pointerStart - (isVertical(dir) ? pointer.pageY : pointer.pageX)
          const velocity = Math.abs(distMoved) / timeTaken
          if (points() !== null) {
            const directionMultiplier = dir === "bottom" || dir === "right" ? 1 : -1
            onReleaseSnapPoints({ draggedDistance: distMoved * directionMultiplier, velocity })
            parent()?.onNestedRelease(true)
            return
          }
          // Moved against the close direction: spring back.
          if (dir === "bottom" || dir === "right" ? distMoved > 0 : distMoved < 0) {
            resetDrawer()
            parent()?.onNestedRelease(true)
            return
          }
          if (velocity > VELOCITY_THRESHOLD) {
            closeDrawer()
            parent()?.onNestedRelease(false)
            return
          }
          const rect = drawer.getBoundingClientRect()
          const visibleHeight = Math.min(rect.height ?? 0, window.innerHeight)
          const visibleWidth = Math.min(rect.width ?? 0, window.innerWidth)
          const horizontal = dir === "left" || dir === "right"
          if (Math.abs(swipeAmount) >= (horizontal ? visibleWidth : visibleHeight) * current.closeThreshold) {
            closeDrawer()
            parent()?.onNestedRelease(false)
            return
          }
          parent()?.onNestedRelease(true)
          resetDrawer()
        }

        // --- events on the content, as vaul's `Content` ------------------------
        const isDeltaInDirection = (delta: { x: number; y: number }, dir: string, threshold = 0) => {
          if (wasBeyondThePoint) return true
          const deltaY = Math.abs(delta.y)
          const deltaX = Math.abs(delta.x)
          const isDeltaX = deltaX > deltaY
          const dFactor = dir === "bottom" || dir === "right" ? 1 : -1
          if (dir === "left" || dir === "right") {
            const isReverse = delta.x * dFactor < 0
            if (!isReverse && deltaX >= 0 && deltaX <= threshold) return isDeltaX
          } else {
            const isReverse = delta.y * dFactor < 0
            if (!isReverse && deltaY >= 0 && deltaY <= threshold) return !isDeltaX
          }
          wasBeyondThePoint = true
          return true
        }
        const handlePointerUp = (event: PointerEvent | null) => {
          pointerStartXY = null
          wasBeyondThePoint = false
          onRelease(event)
        }

        // vaul's `Handle`: a press starts the long-press clock, a click (not a double click, not
        // a long press, not after a drag) cycles the snap points. With `handleOnly` the handle
        // also starts and runs the drag, as the content does not.
        let handleCloseTimer: number | null = null
        let shouldCancelInteraction = false
        const handlePreventsCycle = () =>
          drawer.querySelector("[data-vaul-handle][data-vaul-prevent-cycle]") !== null
        const handleCancelInteraction = () => {
          if (handleCloseTimer !== null) window.clearTimeout(handleCloseTimer)
          shouldCancelInteraction = false
        }
        const handleCycleSnapPoints = () => {
          // Prevent accidental taps while resizing the drawer.
          if (isDragging || handlePreventsCycle() || shouldCancelInteraction) {
            handleCancelInteraction()
            return
          }
          handleCancelInteraction()
          const list = points()
          if (list === null || list.length === 0) {
            if (!current.dismissible) closeDrawer()
            return
          }
          const last = activeSnapPoint() === list[list.length - 1]
          if (last && current.dismissible) {
            closeDrawer()
            return
          }
          const index = list.findIndex((point) => point === activeSnapPoint())
          if (index === -1) return
          setActiveSnapPoint(list[index + 1])
          snapToActive()
        }
        const handleStartCycle = () => {
          // The second click of a double click.
          if (shouldCancelInteraction) {
            handleCancelInteraction()
            return
          }
          later(handleCycleSnapPoints, DOUBLE_TAP_TIMEOUT)
        }
        const handleStartInteraction = () => {
          handleCloseTimer = later(() => {
            // A long press cancels the click.
            shouldCancelInteraction = true
          }, LONG_HANDLE_PRESS_TIMEOUT)
        }
        const inHandle = (target: EventTarget | null) =>
          target instanceof Element && target.closest("[data-vaul-handle]") !== null && drawer.contains(target)

        // A nested drawer's DOM sits inside this one's here (vaul's portals it to the body), so an
        // event from it bubbles up. vaul's `onPress` ignores what the drawer does not `contain`.
        const foreign = (event: Event) =>
          event.target instanceof Element && event.target.closest("[data-vaul-drawer]") !== drawer

        listen<PointerEvent>(drawer, "pointerdown", (event) => {
          if (foreign(event)) return
          // The handle's own `onPointerDown` runs before the content's, as React bubbles.
          if (inHandle(event.target)) {
            if (current.handleOnly) onPress(event)
            handleStartInteraction()
          }
          if (current.handleOnly) return
          pointerStartXY = { x: event.pageX, y: event.pageY }
          onPress(event)
        })
        listen<PointerEvent>(drawer, "pointermove", (event) => {
          if (foreign(event)) return
          if (inHandle(event.target) && current.handleOnly) onDrag(event)
          lastKnownPointer = event
          if (current.handleOnly) return
          if (pointerStartXY === null) return
          const yPosition = event.pageY - pointerStartXY.y
          const xPosition = event.pageX - pointerStartXY.x
          const swipeStartThreshold = event.pointerType === "touch" ? 10 : 2
          const allowed = isDeltaInDirection({ x: xPosition, y: yPosition }, direction(), swipeStartThreshold)
          if (allowed) onDrag(event)
          else if (Math.abs(xPosition) > swipeStartThreshold || Math.abs(yPosition) > swipeStartThreshold) {
            pointerStartXY = null
          }
        })
        listen<PointerEvent>(drawer, "pointerup", (event) => {
          if (foreign(event)) return
          pointerStartXY = null
          wasBeyondThePoint = false
          onRelease(event)
        })
        listen<PointerEvent>(drawer, "pointerout", (event) => {
          if (!foreign(event)) handlePointerUp(lastKnownPointer)
        })
        listen<Event>(drawer, "contextmenu", () => {
          if (lastKnownPointer !== null) handlePointerUp(lastKnownPointer)
        })
        listen<MouseEvent>(drawer, "click", (event) => {
          if (!foreign(event) && inHandle(event.target)) handleStartCycle()
        })
        listen<PointerEvent>(drawer, "pointercancel", (event) => {
          if (!foreign(event) && inHandle(event.target)) handleCancelInteraction()
        })
        if (initialOverlay !== null) listen<MouseEvent>(initialOverlay, "mouseup", (event) => onRelease(event))

        // --- a nested drawer's effect on this one (`onNestedOpenChange` ...) -----
        let nestedTimer = 0
        const onNestedOpenChange = (o: boolean) => {
          const scale = o ? (window.innerWidth - NESTED_DISPLACEMENT) / window.innerWidth : 1
          const initialTranslate = o ? -NESTED_DISPLACEMENT : 0
          if (nestedTimer) window.clearTimeout(nestedTimer)
          const vertical = isVertical(direction())
          set(drawer, {
            transition,
            transform: vertical
              ? `scale(${scale}) translate3d(0, ${initialTranslate}px, 0)`
              : `scale(${scale}) translate3d(${initialTranslate}px, 0, 0)`
          })
          if (!o) {
            nestedTimer = later(() => {
              const translate = getTranslate(drawer, direction())
              set(drawer, {
                transition: "none",
                transform: vertical ? `translate3d(0, ${translate}px, 0)` : `translate3d(${translate}px, 0, 0)`
              })
            }, 500)
          }
        }
        const onNestedDrag = (percentageDragged: number) => {
          if (percentageDragged < 0) return
          const initialScale = (window.innerWidth - NESTED_DISPLACEMENT) / window.innerWidth
          const newScale = initialScale + percentageDragged * (1 - initialScale)
          const newTranslate = -NESTED_DISPLACEMENT + percentageDragged * NESTED_DISPLACEMENT
          const vertical = isVertical(direction())
          set(drawer, {
            transform: vertical
              ? `scale(${newScale}) translate3d(0, ${newTranslate}px, 0)`
              : `scale(${newScale}) translate3d(${newTranslate}px, 0, 0)`,
            transition: "none"
          })
        }
        const onNestedRelease = (o: boolean) => {
          const vertical = isVertical(direction())
          const dim = vertical ? window.innerHeight : window.innerWidth
          const scale = o ? (dim - NESTED_DISPLACEMENT) / dim : 1
          const translate = o ? -NESTED_DISPLACEMENT : 0
          if (o) {
            set(drawer, {
              transition,
              transform: vertical
                ? `scale(${scale}) translate3d(0, ${translate}px, 0)`
                : `scale(${scale}) translate3d(${translate}px, 0, 0)`
            })
          }
        }
        parents.set(current.uid, { onNestedOpenChange, onNestedDrag, onNestedRelease })
        cleanups.push(() => {
          if (parents.get(current.uid)?.onNestedOpenChange === onNestedOpenChange) parents.delete(current.uid)
        })

        // --- what follows `open`: scroll behavior, the scaled background -------
        let wrapperCleanup: (() => void) | null = null
        let backgroundTimer = 0
        const initialBackground = document.body.style.backgroundColor
        const applyOpen = () => {
          if (current.open) {
            document.documentElement.style.scrollBehavior = "auto"
            openTime = Date.now()
            if (current.shouldScaleBackground) {
              window.clearTimeout(backgroundTimer)
              const wrapper = document.querySelector<HTMLElement>("[data-vaul-drawer-wrapper]") ??
                document.querySelector<HTMLElement>("[vaul-drawer-wrapper]")
              if (wrapper === null) return
              const vertical = isVertical(direction())
              if (current.setBackgroundColorOnScale && !current.noBodyStyles) assign(document.body, { background: "black" })
              assign(wrapper, {
                transformOrigin: vertical ? "top" : "left",
                transitionProperty: "transform, border-radius",
                transitionDuration: "0.5s",
                transitionTimingFunction: ease
              })
              wrapperCleanup = assign(wrapper, {
                borderRadius: `${BORDER_RADIUS}px`,
                overflow: "hidden",
                transform: vertical
                  ? `scale(${getScale()}) translate3d(0, calc(env(safe-area-inset-top) + 14px), 0)`
                  : `scale(${getScale()}) translate3d(calc(env(safe-area-inset-top) + 14px), 0, 0)`
              })
            }
          }
        }
        const releaseOpen = () => {
          document.documentElement.style.removeProperty("scroll-behavior")
          if (wrapperCleanup !== null) {
            wrapperCleanup()
            wrapperCleanup = null
            backgroundTimer = window.setTimeout(() => {
              if (initialBackground) document.body.style.background = initialBackground
              else document.body.style.removeProperty("background")
            }, 500)
          }
        }
        applyOpen()
        // `NestedRoot`'s `onOpenChange(true)`: the parent steps back as this one opens.
        if (current.open) parent()?.onNestedOpenChange(true)

        // --- snap points, once the content is in: the first frame moves it from closed to the point
        writeSnapAttributes()
        if (points() !== null) {
          const frame = requestAnimationFrame(() => {
            // `delayedSnapPoints`: the CSS transition from the closed position to `--snap-point-height` starts here.
            drawer.setAttribute("data-vaul-delayed-snap-points", "true")
          })
          cleanups.push(() => cancelAnimationFrame(frame))
        }
        const onWindowResize = () => {
          offsets = computeOffsets()
          writeSnapAttributes()
          snapToActive()
        }
        listen<UIEvent>(window, "resize", onWindowResize)

        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            for (const cleanup of cleanups) cleanup()
            for (const id of timers) window.clearTimeout(id)
            releaseOpen()
          })
        )
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              const was = current.open
              const previousSnap = current.snap
              current = next
              if (next.snap !== previousSnap) {
                const before = snapSpec
                snapSpec = JSON.parse(next.snap) as SnapSpec
                if (before.points === null && snapSpec.points !== null) activeUncontrolled = snapSpec.points[0]
                offsets = computeOffsets()
                writeSnapAttributes()
                snapToActive()
              }
              if (was !== next.open) {
                if (next.open) {
                  closeHandled = false
                  // `onOpenChange(true)` of a nested drawer: the parent steps back.
                  parent()?.onNestedOpenChange(true)
                  applyOpen()
                } else {
                  // A close that did not come from this mount (Escape, outside press, `Close`):
                  // `closeDrawer(true)`.
                  if (!closeHandled) closeDrawer(true)
                  closeHandled = false
                  releaseOpen()
                }
                writeSnapAttributes()
              }
            })
          )
        )
      })
    )
)

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

/** The drawer's state: Radix's `Dialog` with controllable `open` / `defaultOpen`, and vaul's `dismissible`. */
export const DrawerState = openState({
  name: "DrawerState",
  kit: KitDialog,
  props: {
    modal: Schema.optional(DialogModal),
    forceRenderBackdrop: Schema.optional(Schema.Boolean),
    finalFocus: Schema.optional(Schema.Boolean),
    initialFocus: Schema.optional(Schema.Boolean),
    dismissible: Schema.optional(Schema.Boolean)
  }
})

type KitParts = Parameters<Parameters<typeof DrawerState>[1]["view"]>[0]
type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>
type Button<M> = ReturnType<Html.H<M>["button"]["attr"]>

const overlayClass = "fixed inset-0 z-50 bg-foreground/20 backdrop-blur-sm"
const contentClass = [
  "fixed inset-x-0 bottom-0 z-50 mt-24 flex h-auto flex-col",
  "rounded-t-[1.25rem] border-t border-border bg-background",
  "shadow-[0_-0.25rem_1.5rem_0_oklch(0_0_0/0.06)]"
]

export interface DrawerParts<M> {
  readonly open: boolean
  /** `<DrawerTrigger>`: pass the button builder (`asChild`), `h.button` when left out. */
  readonly trigger: (element?: Button<M>) => Button<M>
  /** `<DrawerContent>`: the portal, overlay, content and handle. Chain the children. */
  readonly content: (options?: ClassOption) => Div<M> | undefined
  readonly title: (options?: ClassOption) => ReturnType<Html.H<M>["h2"]["attr"]>
  readonly description: (options?: ClassOption) => ReturnType<Html.H<M>["p"]["attr"]>
  /** `<DrawerClose>`: pass the button builder (`asChild`), `h.button` when left out. */
  readonly close: (element?: Button<M>) => Button<M>
  /**
   * vaul's `<Drawer.Handle>` (shadcn's own handle is a plain `div`, which does not take part):
   * with `handleOnly` it alone starts a drag, and a click on it cycles the snap points.
   * `preventCycle` stops the click.
   */
  readonly handle: (options?: ClassOption & { readonly preventCycle?: boolean | undefined }) => Div<M>
  /** vaul's `<Drawer.NestedRoot>`: a drawer inside this one, which the parent scales back for. */
  readonly nested: <C2>(options: DrawerOptions<M, C2>) => any
}


export interface DrawerOptions<M, C> {
  readonly key?: string | undefined
  readonly defaultOpen?: boolean | undefined
  readonly open?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
  readonly modal?: boolean | "trap-focus" | undefined
  /** The edge the drawer sits on and is dragged toward: `"bottom"` by default. */
  readonly direction?: Direction | undefined
  /** `false` refuses every close: Escape, outside press and `DrawerClose`. */
  readonly dismissible?: boolean | undefined
  /** `true` by default: scales a `[data-vaul-drawer-wrapper]` back while the drawer is open. */
  readonly shouldScaleBackground?: boolean | undefined
  readonly setBackgroundColorOnScale?: boolean | undefined
  readonly noBodyStyles?: boolean | undefined
  /** The share of its size a drag must pass to close the drawer. 0.25 by default. */
  readonly closeThreshold?: number | undefined
  readonly scrollLockTimeout?: number | undefined
  /** Points the drawer rests at, from the closed edge: fractions of the window or pixel strings. */
  readonly snapPoints?: ReadonlyArray<DrawerSnapPoint> | undefined
  /** The snap point index from which the overlay shows; the last by default. */
  readonly fadeFromIndex?: number | undefined
  /** Controlled snap point. With it the drawer keeps none of its own; change it from `onSnapPointChange`. */
  readonly activeSnapPoint?: DrawerSnapPoint | null | undefined
  /** vaul's `setActiveSnapPoint`: the drawer moves to a snap point (a release, the handle). */
  readonly onSnapPointChange?: ((snapPoint: DrawerSnapPoint | null) => M | undefined) | undefined
  /** `true`: a release moves one snap point at a time, whatever the velocity. */
  readonly snapToSequentialPoint?: boolean | undefined
  /** `true`: only a `parts.handle()` starts a drag. */
  readonly handleOnly?: boolean | undefined
  readonly view: (drawer: DrawerParts<M>) => C
}

type InternalOptions<M, C> = DrawerOptions<M, C> & { readonly parentUid?: string | undefined }

/** vaul's `Drawer` as shadcn styles it: a dialog that slides from an edge and is dragged away. */
const Drawer = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: InternalOptions<M, C>) => {
  const uid = h.id("vaul-drawer", options.key ?? "")
  return DrawerState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      forceRenderBackdrop: true,
      finalFocus: false,
      initialFocus: false,
      ...(options.open === undefined ? {} : { open: options.open }),
      ...(options.defaultOpen === undefined ? {} : { defaultOpen: options.defaultOpen }),
      ...(options.modal === undefined ? {} : { modal: options.modal }),
      ...(options.dismissible === undefined ? {} : { dismissible: options.dismissible })
    } as any,
    onEmit: {
      OpenChanged: ({ open }: { open: boolean }) => options.onOpenChange?.(open),
      HostEmitted: ({ name, value }: { name: string; value: unknown }) =>
        name === "snap" ? options.onSnapPointChange?.((value ?? null) as DrawerSnapPoint | null) : undefined
    },
    view: (parts: KitParts) => options.view(styledParts(h, parts, options, uid))
  } as any)
}

const styledParts = <M, C>(
  h: Html.H<M>,
  parts: KitParts,
  options: InternalOptions<M, C>,
  uid: string
): DrawerParts<M> => {
  const open = parts.open
  const direction = options.direction ?? "bottom"
  const modal = options.modal !== false
  const hasSnapPoints = options.snapPoints !== undefined && options.snapPoints.length > 0
  const snap: SnapSpec = {
    points: options.snapPoints === undefined ? null : options.snapPoints,
    controlled: options.activeSnapPoint !== undefined,
    active: options.activeSnapPoint ?? null,
    fade: options.fadeFromIndex ?? null,
    sequential: options.snapToSequentialPoint === true
  }
  return {
    open,
    trigger: (element) =>
      stateAttrs((parts.trigger((element ?? h.button) as any) as any).attr("type", "button"), open) as any,
    content: (contentOptions = {}) => {
      if (!parts.mounted) return undefined
      const kit: any = parts
      const animate = !(options.defaultOpen === true && options.open === undefined)
      const handle = h.div.attr("class", "mx-auto mt-3 h-1.5 w-12 rounded-full bg-border")
      const popup = stateAttrs(
        kit.popup(h.div.attr("class", cn(...contentClass, contentOptions.className)).children(handle)),
        open
      )
        .attrs({
          "data-vaul-drawer-direction": direction,
          "data-vaul-drawer": "",
          "data-vaul-delayed-snap-points": "false",
          "data-vaul-snap-points": open && hasSnapPoints ? "true" : "false",
          "data-vaul-custom-container": "false",
          "data-vaul-animate": animate ? "true" : "false",
          inert: undefined
        } as any)
        .onMount(RadixFocus({ select: true, focusIn: false, returnTo: parts.triggerId }))
      return popup.forward((node: any) =>
        kit.portal(
          kit.host(
            h.div,
            VaulDrawer({
              uid,
              open,
              direction,
              dismissible: options.dismissible !== false,
              closeThreshold: options.closeThreshold ?? 0.25,
              scrollLockTimeout: options.scrollLockTimeout ?? 100,
              shouldScaleBackground: options.shouldScaleBackground ?? true,
              setBackgroundColorOnScale: options.setBackgroundColorOnScale ?? true,
              noBodyStyles: options.noBodyStyles ?? false,
              animate,
              handleOnly: options.handleOnly === true,
              parent: options.parentUid ?? null,
              snap: JSON.stringify(snap)
            })
          )
        ).children(
          modal
            ? stateAttrs(kit.backdrop(h.div.attr("class", overlayClass)), open).attrs({
              "data-vaul-overlay": "",
              "data-vaul-snap-points": open && hasSnapPoints ? "true" : "false",
              // With snap points the mount owns it (`isOpen && shouldFade`, which follows the active point).
              ...(hasSnapPoints ? {} : { "data-vaul-snap-points-overlay": open ? "true" : "false" }),
              "data-vaul-animate": animate ? "true" : "false"
            } as any)
            : undefined,
          node
        )
      ) as any
    },
    title: (titleOptions = {}) =>
      parts.title(
        h.h2.attr("class", cn("text-lg font-semibold leading-none tracking-tight", titleOptions.className))
      ) as any,
    description: (descriptionOptions = {}) =>
      parts.description(h.p.attr("class", cn("text-sm text-muted-foreground", descriptionOptions.className))) as any,
    close: (element) => parts.close((element ?? h.button) as any) as any,
    handle: (handleOptions = {}) =>
      h.div
        .attrs({
          "data-vaul-drawer-visible": open ? "true" : "false",
          "data-vaul-handle": "",
          "aria-hidden": "true",
          ...(handleOptions.preventCycle === true ? { "data-vaul-prevent-cycle": "" } : {}),
          ...(handleOptions.className === undefined ? {} : { class: handleOptions.className })
        } as any)
        .children(h.span.attrs({ "data-vaul-handle-hitarea": "", "aria-hidden": "true" } as any)) as any,
    nested: (nestedOptions) => Drawer(h, { ...(nestedOptions as any), parentUid: uid })
  }
}

/** `<DrawerHeader>`. */
const DrawerHeader = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div.attr("class", cn("grid gap-1.5 p-6 text-center sm:text-left", options.className))

/** `<DrawerFooter>`. */
const DrawerFooter = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.div.attr("class", cn("mt-auto flex flex-col gap-2 p-6", options.className))

export { Drawer, DrawerFooter, DrawerHeader }
