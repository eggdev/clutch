/**
 * Private gesture helpers for the drag-driven ix-* components (reorder list,
 * swipe deck, snap carousel): what motion/react's `drag`, `useMotionValue`
 * and `useTransform` do, on vanilla motion values.
 *
 * - `PanSession`: motion's pan gesture (a 3px distance threshold, pointer
 *   history for velocity over the last 100ms, per-frame throttling).
 * - `dragController`: `drag="x" | "y"` with `dragConstraints`, `dragElastic`,
 *   `dragDirectionLock`, `dragMomentum` and `dragSnapToOrigin`, driving one
 *   motion value, with the inertia/bounce animation on release.
 * - `interp`: `useTransform(value, input, output)`.
 * - `transformString`: the CSS motion renders for x / y / scale / rotate.
 */
import {
  animate,
  cancelFrame,
  frame,
  frameData,
  isPrimaryPointer,
  mixNumber,
  motionValue,
  type MotionValue
} from "motion"

export { motionValue, type MotionValue }

// -----------------------------------------------------------------------------
// Pan session
// -----------------------------------------------------------------------------

export interface Point {
  x: number
  y: number
}

export interface PanInfo {
  readonly point: Point
  readonly delta: Point
  readonly offset: Point
  readonly velocity: Point
}

interface HistoryEntry extends Point {
  timestamp: number
}

interface PanHandlers {
  onSessionStart?: (event: PointerEvent, info: PanInfo) => void
  onStart?: (event: PointerEvent, info: PanInfo) => void
  onMove?: (event: PointerEvent, info: PanInfo) => void
  onEnd?: (event: PointerEvent, info: PanInfo) => void
  onSessionEnd?: (event: PointerEvent, info: PanInfo) => void
  resumeAnimation?: () => void
}

const subtract = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })

const velocityOf = (history: ReadonlyArray<HistoryEntry>, timeDelta: number): Point => {
  if (history.length < 2) return { x: 0, y: 0 }
  let i = history.length - 1
  let stamped: HistoryEntry | null = null
  const last = history[history.length - 1]!
  while (i >= 0) {
    stamped = history[i]!
    if (last.timestamp - stamped.timestamp > timeDelta * 1000) break
    i--
  }
  if (stamped === null) return { x: 0, y: 0 }
  // A stale pointer-down point must not dilute a hold-then-flick.
  if (stamped === history[0] && history.length > 2 && last.timestamp - stamped.timestamp > timeDelta * 1000 * 2) {
    stamped = history[1]!
  }
  const time = (last.timestamp - stamped.timestamp) / 1000
  if (time === 0) return { x: 0, y: 0 }
  const v = { x: (last.x - stamped.x) / time, y: (last.y - stamped.y) / time }
  if (v.x === Infinity) v.x = 0
  if (v.y === Infinity) v.y = 0
  return v
}

const panInfo = (point: Point, history: ReadonlyArray<HistoryEntry>): PanInfo => ({
  point,
  delta: subtract(point, history[history.length - 1]!),
  offset: subtract(point, history[0]!),
  velocity: velocityOf(history, 0.1)
})

const pagePoint = (event: PointerEvent): Point => ({ x: event.pageX, y: event.pageY })

/** motion's `PanSession`: window-level listeners from a pointerdown. */
export class PanSession {
  private history: Array<HistoryEntry>
  private startEvent: PointerEvent | null = null
  private lastMoveEvent: PointerEvent | null = null
  private lastMoveInfo: { point: Point } | null = null
  private removeListeners: () => void = () => undefined
  private readonly handlers: PanHandlers
  private readonly distanceThreshold: number
  private readonly ended = { value: false }

  constructor(event: PointerEvent, handlers: PanHandlers, options: { distanceThreshold?: number } = {}) {
    this.handlers = handlers
    this.distanceThreshold = options.distanceThreshold ?? 3
    this.history = []
    if (!isPrimaryPointer(event)) return
    const point = pagePoint(event)
    this.history = [{ ...point, timestamp: frameData.timestamp }]
    handlers.onSessionStart?.(event, panInfo(point, this.history))
    const opts = { passive: true, capture: true } as const
    window.addEventListener("pointermove", this.handlePointerMove, opts)
    window.addEventListener("pointerup", this.handlePointerUp, opts)
    window.addEventListener("pointercancel", this.handlePointerUp, opts)
    this.removeListeners = () => {
      window.removeEventListener("pointermove", this.handlePointerMove, opts)
      window.removeEventListener("pointerup", this.handlePointerUp, opts)
      window.removeEventListener("pointercancel", this.handlePointerUp, opts)
    }
  }

  private updatePoint = () => {
    if (!(this.lastMoveEvent && this.lastMoveInfo)) return
    const info = panInfo(this.lastMoveInfo.point, this.history)
    const started = this.startEvent !== null
    const past = Math.hypot(info.offset.x, info.offset.y) >= this.distanceThreshold
    if (!started && !past) return
    this.history.push({ ...info.point, timestamp: frameData.timestamp })
    if (!started) {
      this.handlers.onStart?.(this.lastMoveEvent, info)
      this.startEvent = this.lastMoveEvent
    }
    this.handlers.onMove?.(this.lastMoveEvent, info)
  }

  private handlePointerMove = (event: PointerEvent) => {
    this.lastMoveEvent = event
    this.lastMoveInfo = { point: pagePoint(event) }
    frame.update(this.updatePoint, true)
  }

  private handlePointerUp = (event: PointerEvent) => {
    this.end()
    if (this.startEvent === null) this.handlers.resumeAnimation?.()
    if (!(this.lastMoveEvent && this.lastMoveInfo)) {
      // No move: the session ends where it began.
      return
    }
    const info = panInfo(event.type === "pointercancel" ? this.lastMoveInfo.point : pagePoint(event), this.history)
    if (this.startEvent !== null) this.handlers.onEnd?.(event, info)
    this.handlers.onSessionEnd?.(event, info)
  }

  end() {
    if (this.ended.value) return
    this.ended.value = true
    this.removeListeners()
    cancelFrame(this.updatePoint)
  }
}

// -----------------------------------------------------------------------------
// Drag
// -----------------------------------------------------------------------------

type Axis = "x" | "y"

export interface DragConfig {
  readonly axis: Axis
  /** `dragDirectionLock`. */
  readonly directionLock?: boolean
  /** `dragMomentum`: the release velocity carries on (inertia). Default true. */
  readonly momentum?: boolean
  /** `dragElastic` (0 to 1): how far past a constraint the value follows the pointer. Default 0.35. */
  readonly elastic?: number
  /**
   * `dragConstraints`, resolved at the start of each drag, relative to the
   * value's resting position (`{ left, right }` for x, `{ top, bottom }` for y).
   */
  readonly constraints?: () => { min?: number; max?: number } | undefined
  /** `dragSnapToOrigin`. */
  readonly snapToOrigin?: boolean
  /** `dragTransition`. */
  readonly transition?: { readonly bounceStiffness?: number; readonly bounceDamping?: number }
  readonly canStart?: (event: PointerEvent) => boolean
  readonly onStart?: (info: PanInfo) => void
  readonly onDrag?: (info: PanInfo) => void
  /** Fires after the release animation has started, as `onDragEnd` does. */
  readonly onEnd?: (info: PanInfo) => void
  /** The drag ended, whether it started or not (`whileDrag` returns). */
  readonly onFinish?: () => void
}

const defaultElastic = 0.35

const applyConstraints = (
  point: number,
  { min, max }: { min?: number; max?: number },
  elastic: number
) => {
  if (min !== undefined && point < min) return elastic ? mixNumber(min, point, elastic) : Math.max(point, min)
  if (max !== undefined && point > max) return elastic ? mixNumber(max, point, elastic) : Math.min(point, max)
  return point
}

const directionOf = (offset: Point, lock = 10): Axis | null =>
  Math.abs(offset.y) > lock ? "y" : Math.abs(offset.x) > lock ? "x" : null

export interface DragController {
  readonly dragging: () => boolean
  /** Moves the origin and the value together (the element's layout shifted under the pointer). */
  readonly shift: (delta: number) => void
  readonly destroy: () => void
}

/**
 * `drag` on one axis, driving `value`. `config` is read at each gesture, so
 * it can follow the component's latest arguments.
 */
export const dragController = (
  node: HTMLElement,
  value: MotionValue<number>,
  config: () => DragConfig
): DragController => {
  let session: PanSession | undefined
  let dragging = false
  let direction: Axis | null = null
  let origin = 0
  let constraints: { min?: number; max?: number } | false = false
  let elastic = defaultElastic
  let latestInfo: PanInfo | null = null
  let latestEvent: PointerEvent | null = null

  const allowed = (axis: Axis, cfg: DragConfig) => cfg.axis === axis && (direction === null || direction === axis)

  const animateRelease = (velocity: number) => {
    const cfg = config()
    if (!allowed(cfg.axis, cfg)) return
    let bounds = constraints || {}
    if (cfg.snapToOrigin === true) bounds = { min: 0, max: 0 }
    const elasticOn = (cfg.elastic ?? defaultElastic) !== 0
    animate(value, 0, {
      type: "inertia",
      velocity: cfg.momentum === false ? 0 : velocity,
      bounceStiffness: elasticOn ? 200 : 1000000,
      bounceDamping: elasticOn ? 40 : 10000000,
      timeConstant: 750,
      restDelta: 1,
      restSpeed: 10,
      ...(cfg.transition ?? {}),
      ...bounds
    } as never)
  }

  const finish = (info: PanInfo | null, event: PointerEvent | null) => {
    const wasDragging = dragging
    dragging = false
    session?.end()
    session = undefined
    const cfg = config()
    cfg.onFinish?.()
    if (!wasDragging || info === null || event === null) return
    animateRelease(info.velocity[cfg.axis])
    frame.postRender(() => cfg.onEnd?.(info))
  }

  const onPointerDown = (event: PointerEvent) => {
    const cfg = config()
    const target = event.target as Element | null
    if (target !== node && target instanceof HTMLElement && target.matches("input, textarea, select, [contenteditable='true']")) {
      return
    }
    if (cfg.canStart !== undefined && !cfg.canStart(event)) return
    session?.end()
    session = new PanSession(event, {
      onSessionStart: () => {
        value.stop()
      },
      onStart: (e, info) => {
        const current = config()
        dragging = true
        direction = null
        latestEvent = e
        latestInfo = info
        const resolved = current.constraints?.()
        constraints = resolved ?? false
        elastic = current.elastic ?? defaultElastic
        origin = value.get() || 0
        frame.update(() => current.onStart?.(info), false, true)
      },
      onMove: (e, info) => {
        const current = config()
        latestEvent = e
        latestInfo = info
        if (current.directionLock === true && direction === null) {
          direction = directionOf(info.offset)
          return
        }
        if (allowed(current.axis, current)) {
          let next = origin + info.offset[current.axis]
          if (constraints) next = applyConstraints(next, constraints, elastic)
          value.set(next)
        }
        frame.update(() => current.onDrag?.(info), false, true)
      },
      onSessionEnd: (e, info) => finish(info, e),
      resumeAnimation: () => {
        const current = config()
        if (current.snapToOrigin === true || constraints) animateRelease(0)
        config().onFinish?.()
      }
    }, { distanceThreshold: 3 })
  }

  node.addEventListener("pointerdown", onPointerDown)
  return {
    dragging: () => dragging,
    shift: (delta) => {
      if (!dragging) return
      origin += delta
      value.set(value.get() + delta)
    },
    destroy: () => {
      node.removeEventListener("pointerdown", onPointerDown)
      session?.end()
      if (dragging) finish(latestInfo, latestEvent)
    }
  }
}

// -----------------------------------------------------------------------------
// Value helpers
// -----------------------------------------------------------------------------

/** `useTransform(value, input, output, { clamp })` as a function. */
export const interp = (input: ReadonlyArray<number>, output: ReadonlyArray<number>, clamp = true) =>
  (v: number): number => {
    const last = input.length - 1
    let i = 0
    while (i < last - 1 && v >= input[i + 1]!) i++
    const lo = input[i]!
    const hi = input[i + 1]!
    let t = hi === lo ? 0 : (v - lo) / (hi - lo)
    if (clamp) t = Math.min(1, Math.max(0, t))
    return output[i]! + (output[i + 1]! - output[i]!) * t
  }

/**
 * The transform motion renders for these values, in motion's order
 * (translateX, translateY, scale, rotate).
 */
export const transformString = (values: {
  x?: number | undefined
  y?: number | undefined
  scale?: number | undefined
  rotate?: number | undefined
}): string => {
  const parts: Array<string> = []
  if (values.x !== undefined) parts.push(`translateX(${values.x}px)`)
  if (values.y !== undefined) parts.push(`translateY(${values.y}px)`)
  if (values.scale !== undefined) parts.push(`scale(${values.scale})`)
  if (values.rotate !== undefined) parts.push(`rotate(${values.rotate}deg)`)
  return parts.length === 0 ? "none" : parts.join(" ")
}

/** The element's layout box with its own transform removed, relative to `origin`. */
export const layoutBox = (node: HTMLElement, origin: Element): { top: number; bottom: number; left: number; right: number } => {
  const saved = node.style.transform
  node.style.transform = "none"
  const rect = node.getBoundingClientRect()
  node.style.transform = saved
  const base = origin.getBoundingClientRect()
  return {
    top: rect.top - base.top,
    bottom: rect.bottom - base.top,
    left: rect.left - base.left,
    right: rect.right - base.left
  }
}
