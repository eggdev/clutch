/**
 * The slice of `@visx/zoom` (and its `@use-gesture` bindings) the choropleth
 * chart uses: matrix math, `scale` about a point, `setTranslate`, the scale
 * constraint, and a mount that listens for the wheel and a pointer drag on the
 * chart's svg.
 *
 * The gesture follows use-gesture's drag with `filterTaps: true`: a drag
 * starts at the first pointer move that travels 3px (on either axis) from the
 * press, and that move only starts it (visx's `dragMove` runs with the render
 * from before the start, where `isDragging` is still false). Later moves
 * translate by their distance from the start point. The pointer is captured
 * on the pressed element, so hover does not change while dragging. A wheel
 * event scales about the pointer: `wheelDelta` supplies the factor.
 *
 * Pinch follows use-gesture's pinch through `Zoom`'s `handlePinch` and the
 * default `pinchDelta` (a 10% step per event, 1.1 or 0.9 by whether the
 * pinch offset sits below the offset the gesture started from). It binds the
 * devices use-gesture picks: Safari's `gesture*` events, two pointers on a
 * touch screen (`maxTouchPoints > 1`), and a `ctrl` + wheel event (a
 * trackpad pinch outside Safari). As in use-gesture the handler also runs
 * when the pinch starts and ends, so each pinch ends with one more step.
 * Starting a pinch ends a drag in progress.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import type { TransformMatrix } from "./choropleth-context"

export const identityMatrix = (): TransformMatrix => ({
  scaleX: 1,
  scaleY: 1,
  translateX: 0,
  translateY: 0,
  skewX: 0,
  skewY: 0
})

const createMatrix = (partial: Partial<TransformMatrix>): TransformMatrix => ({ ...identityMatrix(), ...partial })

export function inverseMatrix({ scaleX, scaleY, translateX, translateY, skewX, skewY }: TransformMatrix): TransformMatrix {
  const denominator = scaleX * scaleY - skewY * skewX
  return {
    scaleX: scaleY / denominator,
    scaleY: scaleX / denominator,
    translateX: (scaleY * translateX - skewX * translateY) / -denominator,
    translateY: (skewY * translateX - scaleX * translateY) / denominator,
    skewX: skewX / -denominator,
    skewY: skewY / -denominator
  }
}

export const applyMatrixToPoint = (m: TransformMatrix, { x, y }: { x: number; y: number }) => ({
  x: m.scaleX * x + m.skewX * y + m.translateX,
  y: m.skewY * x + m.scaleY * y + m.translateY
})

export const applyInverseMatrixToPoint = (m: TransformMatrix, point: { x: number; y: number }) =>
  applyMatrixToPoint(inverseMatrix(m), point)

const scaleMatrix = (scaleX: number, maybeScaleY?: number) => createMatrix({ scaleX, scaleY: maybeScaleY || scaleX })
const translateMatrix = (translateX: number, translateY: number) => createMatrix({ translateX, translateY })

function multiplyMatrices(m1: TransformMatrix, m2: TransformMatrix): TransformMatrix {
  return {
    scaleX: m1.scaleX * m2.scaleX + m1.skewX * m2.skewY,
    scaleY: m1.skewY * m2.skewX + m1.scaleY * m2.scaleY,
    translateX: m1.scaleX * m2.translateX + m1.skewX * m2.translateY + m1.translateX,
    translateY: m1.skewY * m2.translateX + m1.scaleY * m2.translateY + m1.translateY,
    skewX: m1.scaleX * m2.skewX + m1.skewX * m2.scaleY,
    skewY: m1.skewY * m2.scaleX + m1.scaleY * m2.skewY
  }
}

const composeMatrices = (first: TransformMatrix, ...rest: TransformMatrix[]): TransformMatrix =>
  rest.reduce(multiplyMatrices, first)

/** `zoom.toString()`: the SVG `transform` attribute for a matrix. */
export const matrixToString = ({ translateX, translateY, scaleX, scaleY, skewX, skewY }: TransformMatrix) =>
  `matrix(${scaleX}, ${skewY}, ${skewX}, ${scaleY}, ${translateX}, ${translateY})`

/** The constraint of `Zoom`: a scale outside `[min, max]` keeps the previous matrix. */
export function constrainScale(
  next: TransformMatrix,
  prev: TransformMatrix,
  limits: { min: number; max: number }
): TransformMatrix {
  const { scaleX, scaleY } = next
  if (scaleX > limits.max || scaleX < limits.min || scaleY > limits.max || scaleY < limits.min) return prev
  return next
}

/** `zoom.scale({ scaleX, scaleY, point })`: scale about `point` (the centre when absent). */
export function scaleAbout(
  matrix: TransformMatrix,
  factor: { scaleX: number; scaleY?: number | undefined },
  point: { x: number; y: number }
): TransformMatrix {
  const scaleY = factor.scaleY || factor.scaleX
  const translate = applyInverseMatrixToPoint(matrix, point)
  return composeMatrices(
    matrix,
    translateMatrix(translate.x, translate.y),
    scaleMatrix(factor.scaleX, scaleY),
    translateMatrix(-translate.x, -translate.y)
  )
}

/** The chart's `wheelDelta`: a wheel step scales by 5%. */
export const choroplethWheelDelta = (deltaY: number) => {
  const zoomScale = deltaY > 0 ? 0.95 : 1.05
  return { scaleX: zoomScale, scaleY: zoomScale }
}

/** What the mount reports: the matrix and whether a drag is in progress. */
export interface ChoroplethZoomReport {
  matrix: TransformMatrix
  dragging: boolean
}

interface ZoomArgs {
  min: number
  max: number
  width: number
  height: number
  initial: string
  /** Changes whenever the chart's own state does (React re-renders `Zoom` with it). */
  renders: string
  /** The hovered feature, which is part of `renders` for React but is held still by a pointer capture. */
  hover: string
}

/** Pixels a pointer must travel from the press before a drag starts (use-gesture `tapsThreshold`). */
const DRAG_THRESHOLD = 3

/** use-gesture's wheel constants: `deltaMode` line and page heights, and the wheel-to-scale ratio. */
const LINE_HEIGHT = 40
const PAGE_HEIGHT = 800
const PINCH_WHEEL_RATIO = 100
/** How long after the last `ctrl` + wheel event the wheel pinch ends (use-gesture's `timeoutStore` default). */
const WHEEL_END_MS = 140

/** Which events start a pinch, chosen as use-gesture's `pinchConfigResolver.device` does. */
const pinchDevice = (): "gesture" | "pointer" | undefined => {
  const touch = "ontouchstart" in window
  let gesture = false
  try {
    gesture = "constructor" in (window as unknown as { GestureEvent: object }).GestureEvent
  } catch {
    gesture = false
  }
  if (!touch && gesture) return "gesture"
  if (touch || navigator.maxTouchPoints > 1) return "onpointerdown" in window ? "pointer" : undefined
  return undefined
}

/** use-gesture `distanceAngle` of two pointers: distance and midpoint. */
const distanceOrigin = (a: { clientX: number; clientY: number }, b: { clientX: number; clientY: number }) => ({
  distance: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
  origin: { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }
})

/**
 * Zoom and pan of the svg this mount sits on. It owns the matrix (visx keeps
 * it in a ref beside the state) and reports every change; the owner draws it.
 */
export const ChoroplethZoomMount = Mount.makeStream(
  "ChoroplethZoom",
  {
    args: {
      min: Schema.Number,
      max: Schema.Number,
      width: Schema.Number,
      height: Schema.Number,
      initial: Schema.String,
      renders: Schema.String,
      hover: Schema.String
    }
  },
  (node: Element, args: ZoomArgs, changes) =>
    Stream.callback<ChoroplethZoomReport>(
      Effect.fnUntraced(function*(queue) {
        const svg = node as SVGSVGElement
        let cur = args
        const report = () => Queue.offerUnsafe(queue, { matrix: state.matrix, dragging: state.dragging })

        // `Zoom`'s React state: four `useState` hooks (`transformMatrix`, `isDragging`,
        // `startPoint`, `startTranslate`) that only change when React renders. An
        // update queued by an event handler lands at the end of the batch; handlers
        // read the value of the last render (`state`), and `scale` reads
        // `matrixStateRef` (`ref`), which only an updater function assigns.
        //
        // React computes an update at once (the eager state) when the component's
        // fiber and its alternate both carry no lanes. A render leaves the lanes of
        // the fiber it replaced behind, so the pair is clean again only after two
        // renders with no update between them (or a render that bails out because
        // no state changed). An eager update runs its updater now, so `ref` moves
        // straight away and a second `scale` in the same batch compounds on it;
        // otherwise the updater waits for the render and the second call reads the
        // matrix from before the first.
        interface ZoomState {
          matrix: TransformMatrix
          dragging: boolean
          startPoint: { x: number; y: number } | undefined
          startTranslate: { translateX: number; translateY: number } | undefined
        }
        type HookName = keyof ZoomState
        interface Update {
          hook: HookName
          apply: (prev: never) => unknown
          eager: { value: unknown } | undefined
          lane: number
        }
        let state: ZoomState = {
          matrix: JSON.parse(args.initial) as TransformMatrix,
          dragging: false,
          startPoint: undefined,
          startTranslate: undefined
        }
        let ref = state.matrix
        let currentLanes = 0
        let alternateLanes = 0
        let renderedThisTask = false
        const queued: Update[] = []
        const SYNC_LANE = 2
        const CONTINUOUS_LANE = 8
        const DEFAULT_LANE = 32
        /** React's lane for a non-React update: it follows `window.event` (none in a timer). */
        const requestLane = () => {
          const type = (window.event as Event | undefined)?.type
          switch (type) {
            case "pointerdown":
            case "pointerup":
            case "pointercancel":
            case "click":
            case "keydown":
            case "keyup":
              return SYNC_LANE
            case "pointermove":
            case "pointerover":
            case "pointerout":
            case "pointerenter":
            case "pointerleave":
            case "wheel":
            case "touchmove":
              return CONTINUOUS_LANE
            default:
              return DEFAULT_LANE
          }
        }
        /** A render ends a task's worth of batching: later renders are separate commits. */
        const boundary = new MessageChannel()
        boundary.port1.onmessage = () => {
          renderedThisTask = false
        }
        const render = () => {
          if (queued.length === 0) return
          const updates = queued.splice(0)
          const next: Record<HookName, unknown> = { ...state }
          let renderLanes = 0
          for (const update of updates) {
            renderLanes |= update.lane
            next[update.hook] = update.eager ? update.eager.value : (update.apply as (prev: unknown) => unknown)(next[update.hook])
          }
          const changed = (Object.keys(next) as HookName[]).some((key) => !Object.is(next[key], state[key]))
          // The fiber that rendered is clean; the one it replaced keeps its lanes, unless the
          // render bailed out (no state changed), which removes the rendered lanes from it.
          alternateLanes = changed ? currentLanes : currentLanes & ~renderLanes
          currentLanes = 0
          renderedThisTask = true
          boundary.port2.postMessage(null)
          if (changed) {
            state = next as unknown as ZoomState
            report()
          }
        }
        const channel = new MessageChannel()
        let taskScheduled = false
        channel.port1.onmessage = () => {
          taskScheduled = false
          render()
        }
        const schedule = (lane: number) => {
          if (lane === SYNC_LANE) {
            queueMicrotask(render)
            return
          }
          if (taskScheduled) return
          taskScheduled = true
          channel.port2.postMessage(null)
        }
        /** `setState(updater)`. */
        const dispatch = <K extends HookName>(hook: K, apply: (prev: ZoomState[K]) => ZoomState[K]) => {
          const lane = requestLane()
          let eager: Update["eager"]
          if (currentLanes === 0 && alternateLanes === 0) {
            const value = apply(state[hook])
            if (Object.is(value, state[hook])) return
            eager = { value }
          }
          queued.push({ hook, apply: apply as (prev: never) => unknown, eager, lane })
          currentLanes |= lane
          alternateLanes |= lane
          schedule(lane)
        }
        const setValue = <K extends HookName>(hook: K, value: ZoomState[K]) => dispatch(hook, () => value)
        /** A render the chart caused (hover, tooltip, reveal): the component renders again. */
        const ambientRender = () => {
          if (queued.length > 0 || renderedThisTask) return
          alternateLanes = currentLanes
          currentLanes = 0
        }
        /** `setTransformMatrix`: the updater runs `constrain` against the previous matrix. */
        const setMatrix = (next: TransformMatrix) =>
          dispatch("matrix", (prev) => {
            const constrained = constrainScale(next, prev, cur)
            ref = constrained
            return constrained
          })
        const localPoint = (event: { clientX: number; clientY: number }) => {
          const rect = svg.getBoundingClientRect()
          return { x: event.clientX - rect.left - svg.clientLeft, y: event.clientY - rect.top - svg.clientTop }
        }
        const scale = (factor: { scaleX: number; scaleY: number }, point: { x: number; y: number } | undefined) => {
          setMatrix(scaleAbout(ref, factor, point ?? { x: cur.width / 2, y: cur.height / 2 }))
          if (state.dragging) {
            const { translateX, translateY } = ref
            setValue("startPoint", point)
            setValue("startTranslate", { translateX, translateY })
          }
        }
        const plainWheel = (event: WheelEvent) => {
          event.preventDefault()
          scale(choroplethWheelDelta(event.deltaY), localPoint(event))
        }
        // `Zoom`'s wheel handler skips an event while a pinch is under way (`pinching`).
        // A `ctrl` + wheel event that starts a pinch reaches it first, though: use-gesture
        // runs the wheel gesture before the pinch gesture, so that one event also scales
        // by the wheel step.
        const onWheel = (event: WheelEvent) => {
          if (!event.ctrlKey) {
            if (pinchActive) return
            return plainWheel(event)
          }
          if (!pinchActive) plainWheel(event)
          wheelPinch(event)
        }

        // Pinch (use-gesture `PinchEngine` and `Zoom.handlePinch`). `offset` is the
        // scale the engine tracks; `lastOffset` is its value when the pinch began.
        let pinchActive = false
        let pinchOffset = 1
        let pinchLastOffset = 1
        let pinchMovement = 0
        let pinchOrigin = { x: 0, y: 0 }
        let pinchRect: { left: number; top: number } | undefined
        // The handler: runs on start, every change and the end.
        const pinchHandler = () => {
          pinchRect ??= svg.getBoundingClientRect()
          const step = pinchOffset - pinchLastOffset < 0 ? 0.9 : 1.1
          scale({ scaleX: step, scaleY: step }, { x: pinchOrigin.x - pinchRect.left, y: pinchOrigin.y - pinchRect.top })
        }
        const pinchStart = (origin: { x: number; y: number }) => {
          if (state.dragging) dragEnd()
          pressed = false
          intentional = false
          pinchActive = true
          pinchLastOffset = pinchOffset
          pinchMovement = 0
          pinchRect = undefined
          pinchOrigin = origin
          pinchHandler()
        }
        const pinchEnd = () => {
          if (!pinchActive) return
          pinchActive = false
          pinchHandler()
        }

        // `ctrl` + wheel (a trackpad pinch outside Safari): the scale moves by the wheel delta.
        let wheelEndTimer: ReturnType<typeof setTimeout> | undefined
        const wheelPinch = (event: WheelEvent) => {
          event.preventDefault()
          if (!pinchActive) {
            if (state.dragging) dragEnd()
            pinchActive = true
            pinchLastOffset = pinchOffset
            pinchMovement = 0
            pinchRect = undefined
          }
          const factor = event.deltaMode === 1 ? LINE_HEIGHT : event.deltaMode === 2 ? PAGE_HEIGHT : 1
          pinchMovement += (-(event.deltaY * factor) / PINCH_WHEEL_RATIO) * pinchOffset
          pinchOffset = pinchLastOffset + pinchMovement
          pinchOrigin = { x: event.clientX, y: event.clientY }
          pinchHandler()
          if (wheelEndTimer !== undefined) clearTimeout(wheelEndTimer)
          wheelEndTimer = setTimeout(() => {
            wheelEndTimer = undefined
            pinchEnd()
          }, WHEEL_END_MS)
        }

        const device = pinchDevice()
        // Two pointers on a touch screen.
        const pinchPointers = new Map<number, PointerEvent>()
        const pinchPointerDown = (event: PointerEvent) => {
          if (event.buttons != null && event.buttons % 2 !== 1) return
          if (pinchActive && Array.from(pinchPointers.keys()).every((id) => heldPointers.has(id))) return
          if (pinchPointers.size < 2) pinchPointers.set(event.pointerId, event)
          if (pinchPointers.size < 2) return
          const [a, b] = Array.from(pinchPointers.values()) as [PointerEvent, PointerEvent]
          const { distance, origin } = distanceOrigin(a, b)
          pinchStartDistance = distance
          pinchStart(origin)
        }
        let pinchStartDistance = 0
        const heldPointers = new Set<number>()
        const trackDown = (event: PointerEvent) => heldPointers.add(event.pointerId)
        const trackUp = (event: PointerEvent) => heldPointers.delete(event.pointerId)
        const pinchPointerMove = (event: PointerEvent) => {
          if (pinchPointers.has(event.pointerId)) pinchPointers.set(event.pointerId, event)
          if (!pinchActive || pinchPointers.size < 2) return
          const [a, b] = Array.from(pinchPointers.values()) as [PointerEvent, PointerEvent]
          const { distance, origin } = distanceOrigin(a, b)
          pinchOffset = (1 + (pinchStartDistance === 0 ? 0 : distance / pinchStartDistance - 1)) * pinchLastOffset
          pinchOrigin = origin
          pinchHandler()
        }
        const pinchPointerEnd = (event: PointerEvent) => {
          pinchPointers.delete(event.pointerId)
          if (pinchActive && pinchPointers.size < 2) pinchEnd()
        }
        // Safari's gesture events.
        const gestureStart = (event: Event) => {
          if (event.cancelable) event.preventDefault()
          if (pinchActive) return
          const e = event as unknown as { clientX: number; clientY: number }
          pinchStart({ x: e.clientX, y: e.clientY })
        }
        const gestureChange = (event: Event) => {
          if (event.cancelable) event.preventDefault()
          if (!pinchActive) return
          const e = event as unknown as { scale: number; clientX: number; clientY: number }
          pinchOffset = (1 + (e.scale - 1)) * pinchLastOffset
          pinchOrigin = { x: e.clientX, y: e.clientY }
          pinchHandler()
        }
        const gestureEnd = () => pinchEnd()

        // Drag (use-gesture): press, intentional move, release.
        const cancelTimers = new Set<ReturnType<typeof setTimeout>>()
        let pointerId: number | undefined
        let pressed = false
        let intentional = false
        let last = { x: 0, y: 0 }
        let movement = { x: 0, y: 0 }
        const dragStart = (event: PointerEvent) => {
          const { translateX, translateY } = state.matrix
          const point = localPoint(event)
          setValue("startPoint", point)
          setValue("startTranslate", { translateX, translateY })
          setValue("dragging", true)
        }
        const dragMove = (event: PointerEvent) => {
          const { dragging, startPoint, startTranslate } = state
          if (!dragging || !startPoint || !startTranslate) return
          const current = localPoint(event)
          setMatrix({
            ...state.matrix,
            translateX: startTranslate.translateX + (current.x - startPoint.x),
            translateY: startTranslate.translateY + (current.y - startPoint.y)
          })
        }
        const dragEnd = () => {
          setValue("startPoint", undefined)
          setValue("startTranslate", undefined)
          setValue("dragging", false)
        }
        /** `Zoom`'s `onDrag`: while a pinch is active the drag is cancelled, otherwise it moves. */
        const dragEvent = (event: PointerEvent) => {
          if (pinchActive) {
            pressed = false
            intentional = false
            dragEnd()
            // use-gesture's `cancel()` ends the gesture in a later task: its end event
            // calls `dragEnd` again, which renders with nothing changed.
            const timer = setTimeout(() => {
              cancelTimers.delete(timer)
              dragEnd()
            }, 0)
            cancelTimers.add(timer)
          } else {
            dragMove(event)
          }
        }
        const onPointerDown = (event: PointerEvent) => {
          if (event.buttons !== 1) return
          try {
            ;(event.target as Element).setPointerCapture(event.pointerId)
          } catch {
            // The pointer may already be gone.
          }
          // A second pointer never takes the drag over (it can start a pinch).
          if (heldPointers.size > 1 && pressed) return
          pressed = true
          pointerId = event.pointerId
          intentional = false
          movement = { x: 0, y: 0 }
          last = { x: event.clientX, y: event.clientY }
        }
        const onPointerMove = (event: PointerEvent) => {
          if (!pressed || event.pointerId !== pointerId) return
          movement = { x: movement.x + event.clientX - last.x, y: movement.y + event.clientY - last.y }
          last = { x: event.clientX, y: event.clientY }
          if (!intentional) {
            if (Math.abs(movement.x) >= DRAG_THRESHOLD || Math.abs(movement.y) >= DRAG_THRESHOLD) {
              intentional = true
              dragStart(event)
              dragEvent(event)
            }
            return
          }
          dragEvent(event)
        }
        const onPointerEnd = (event: PointerEvent) => {
          try {
            if ((event.target as Element).hasPointerCapture(event.pointerId)) {
              ;(event.target as Element).releasePointerCapture(event.pointerId)
            }
          } catch {
            // Nothing to release.
          }
          if (!pressed || event.pointerId !== pointerId) return
          pressed = false
          if (intentional) {
            dragEvent(event)
            dragEnd()
          }
          intentional = false
        }

        // A touch must not lose its `pointerdown`: the hover swap re-renders
        // synchronously and would detach the touched path before the browser
        // dispatches `pointerdown` to it, so no handler would ever see the touch
        // sequence (React renders after the event). The window's capture phase runs
        // before the renderer's own listeners: hold a touch `pointerenter` there and
        // replay it once the `pointerdown` has been delivered.
        let heldEnter: { target: Element; init: PointerEventInit } | undefined
        const holdTouchEnter = (event: PointerEvent) => {
          if (event.isTrusted !== true || event.pointerType !== "touch") return
          const target = event.target
          if (!(target instanceof Element) || !svg.contains(target)) return
          event.stopPropagation()
          heldEnter = {
            target,
            init: { pointerId: event.pointerId, pointerType: "touch", isPrimary: event.isPrimary, bubbles: false }
          }
        }
        const replayTouchEnter = () => {
          const held = heldEnter
          heldEnter = undefined
          if (held === undefined) return
          held.target.dispatchEvent(new PointerEvent("pointerenter", held.init))
        }
        window.addEventListener("pointerenter", holdTouchEnter, true)
        svg.addEventListener("wheel", onWheel, { passive: false })
        if (device === "pointer") {
          svg.addEventListener("pointerdown", trackDown, { capture: true })
          for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
            svg.addEventListener(type, trackUp as unknown as EventListener, { capture: true })
          }
          svg.addEventListener("pointerdown", pinchPointerDown)
          svg.addEventListener("pointermove", pinchPointerMove)
          for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
            svg.addEventListener(type, pinchPointerEnd as unknown as EventListener)
          }
        } else if (device === "gesture") {
          svg.addEventListener("gesturestart", gestureStart)
          svg.addEventListener("gesturechange", gestureChange)
          svg.addEventListener("gestureend", gestureEnd)
        }
        svg.addEventListener("pointerdown", onPointerDown)
        svg.addEventListener("pointerdown", replayTouchEnter)
        svg.addEventListener("pointermove", onPointerMove)
        svg.addEventListener("pointerup", onPointerEnd)
        svg.addEventListener("pointercancel", onPointerEnd)
        svg.addEventListener("lostpointercapture", onPointerEnd)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            window.removeEventListener("pointerenter", holdTouchEnter, true)
            svg.removeEventListener("pointerdown", replayTouchEnter)
            svg.removeEventListener("wheel", onWheel)
            if (wheelEndTimer !== undefined) clearTimeout(wheelEndTimer)
            channel.port1.close()
            boundary.port1.close()
            for (const timer of cancelTimers) clearTimeout(timer)
            svg.removeEventListener("pointerdown", trackDown, { capture: true })
            for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
              svg.removeEventListener(type, trackUp as unknown as EventListener, { capture: true })
              svg.removeEventListener(type, pinchPointerEnd as unknown as EventListener)
            }
            svg.removeEventListener("pointerdown", pinchPointerDown)
            svg.removeEventListener("pointermove", pinchPointerMove)
            svg.removeEventListener("gesturestart", gestureStart)
            svg.removeEventListener("gesturechange", gestureChange)
            svg.removeEventListener("gestureend", gestureEnd)
            svg.removeEventListener("pointerdown", onPointerDown)
            svg.removeEventListener("pointermove", onPointerMove)
            svg.removeEventListener("pointerup", onPointerEnd)
            svg.removeEventListener("pointercancel", onPointerEnd)
            svg.removeEventListener("lostpointercapture", onPointerEnd)
          })
        )
        // `Zoom` reads its size, limits and (once) its initial matrix from props.
        yield* Stream.runForEach(changes, (next: ZoomArgs) =>
          Effect.sync(() => {
            const hoverOnly =
              next.hover !== cur.hover &&
              next.renders === cur.renders &&
              next.width === cur.width &&
              next.height === cur.height
            cur = next
            // While a touch is down the original's pointer capture keeps the hovered feature
            // (and so the chart) from re-rendering; here the touched path may be replaced.
            if (hoverOnly && heldPointers.size > 0) return
            ambientRender()
          })
        )
      })
    )
)
