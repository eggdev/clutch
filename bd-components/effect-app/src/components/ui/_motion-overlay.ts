/**
 * Private helpers for the ix-* interaction components: accordion,
 * collapsible-banner, drawer, modal, popover, dropdown, context-menu,
 * command-palette, tooltip-group, lightbox, tabs and segmented-control.
 *
 * - `behavior`: a mount that runs imperative DOM work and reports as it goes.
 * - `FocusChild`: focus the nth child of a list when a counter changes.
 * - `inertOthers`, `lockScroll`, `trapTab`, `FOCUSABLE`: the DOM work the overlays share.
 * - `startPan`: motion's pan session, for the drags that motion/react runs.
 * - `styleText`: CSS text for an inline `style` attribute.
 * - `topLayerStyle`, `showTopLayer`, `hideTopLayer`: draw an overlay in the top
 *   layer (a manual popover), as the originals' portal to `body` does for
 *   clipping and stacking, while it stays in the page tree so Effect UI's
 *   delegated events still reach it.
 */
import { cancelFrame, frame, frameData } from "motion"
import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"

// -----------------------------------------------------------------------------
// behavior
// -----------------------------------------------------------------------------

export interface BehaviorContext<Args, Msg> {
  readonly node: HTMLElement
  readonly args: Args
  readonly send: (message: Msg) => void
}

/**
 * A cleanup with an `update` method: with `restart: "update"` the setup runs
 * once and each change of the args goes to `update`.
 */
export type Cleanup<Args> = (() => void) & { readonly update?: (args: Args) => void }

/**
 * A mount that runs imperative DOM work and reports as it goes. `setup` runs
 * once the element is committed. With `restart: true` (the default) it runs
 * again for each change of the args, after the previous run's cleanup. With
 * `restart: "update"` the cleanup's `update` gets the new args instead.
 * With `restart: false` the first args stay.
 */
export const behavior = <const Fields extends Schema.Struct.Fields, Msg = any>(
  name: string,
  fields: Fields,
  setup: (
    context: BehaviorContext<Schema.Struct<Fields>["Type"], Msg>
  ) => void | (() => void) | Cleanup<Schema.Struct<Fields>["Type"]>,
  options: { readonly restart?: boolean | "update" } = {}
) => {
  const restart = options.restart ?? true
  return Mount.makeStream(
    name,
    { args: fields } as any,
    (node: unknown, args: any, changes: Stream.Stream<any>) =>
      Stream.callback<Msg>((queue) =>
        Effect.gen(function*() {
          if (!(node instanceof HTMLElement)) return
          // A mount runs before the renderer puts the element in the page.
          // One yield later it is connected, and its size and place can be read.
          for (let i = 0; i < 20 && !node.isConnected; i++) yield* Effect.yieldNow
          const send = (message: Msg) => {
            Queue.offerUnsafe(queue, message)
          }
          let cleanup = setup({ node, args, send }) as Cleanup<any> | void
          if (restart === "update") {
            yield* Effect.forkScoped(
              Stream.runForEach(changes, (next) => Effect.sync(() => (cleanup as Cleanup<any> | undefined)?.update?.(next)))
            )
          } else if (restart) {
            yield* Effect.forkScoped(
              Stream.runForEach(changes, (next) =>
                Effect.sync(() => {
                  cleanup?.()
                  cleanup = setup({ node, args: next, send }) as Cleanup<any> | void
                }))
            )
          }
          yield* Effect.addFinalizer(() => Effect.sync(() => cleanup?.()))
        })
      )
  ) as (args: Schema.Struct<Fields>["Type"]) => any
}

/**
 * Focuses the `index`th child of the element each time `seq` changes (not on
 * mount). Runs after the render that moved the selection.
 */
export const FocusChild = Mount.make(
  "OverlayFocusChild",
  { args: { seq: Schema.Number, index: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let seq = args.seq
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seq) return
          seq = next.seq
          const child = node.children[next.index]
          if (child instanceof HTMLElement) child.focus()
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// styles
// -----------------------------------------------------------------------------

/** CSS text for an inline `style` attribute, keys in kebab case. */
export const styleText = (style: Readonly<Record<string, string | undefined>>): string =>
  Object.entries(style)
    .filter((entry): entry is [string, string] => entry[1] !== undefined && entry[1] !== "")
    .map(([name, value]) => `${name}:${value}`)
    .join(";")

// -----------------------------------------------------------------------------
// DOM
// -----------------------------------------------------------------------------

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max))

type Inertable = HTMLElement & { inert?: boolean }

/** Whether anything in the platform sets `inert` the way the originals read it. */
export const setInert = (node: Element, inert: boolean) => {
  ;(node as Inertable).inert = inert
}

// -----------------------------------------------------------------------------
// top layer
// -----------------------------------------------------------------------------

/**
 * The inline reset a full-viewport overlay needs as a manual popover: the
 * user agent gives `[popover]:popover-open` a fit-content box, auto margins, a
 * border, padding and a canvas background. `padding: false` keeps the
 * element's own padding classes. Spread it into the element's `style`.
 */
export const topLayerStyle = (options: { readonly padding?: boolean } = {}): Record<string, string> => ({
  width: "auto",
  height: "auto",
  maxWidth: "none",
  maxHeight: "none",
  margin: "0",
  border: "0",
  background: "transparent",
  color: "inherit",
  ...(options.padding === false ? {} : { padding: "0" })
})

const popoverOpen = (node: HTMLElement): boolean => {
  try {
    return node.matches(":popover-open")
  } catch {
    return false
  }
}

/** Shows an element that has `popover="manual"` in the top layer. */
export const showTopLayer = (node: HTMLElement) => {
  if (node.isConnected && node.hasAttribute("popover") && !popoverOpen(node)) node.showPopover()
}

/** Takes it out of the top layer again. */
export const hideTopLayer = (node: HTMLElement) => {
  if (popoverOpen(node)) node.hidePopover()
}

// -----------------------------------------------------------------------------
// first paint
// -----------------------------------------------------------------------------

const frozen = new Map<string, Record<string, string>>()

/**
 * The first-paint style of one element of one component instance, computed
 * once. A re-render with a changed style would write over what motion has
 * animated, so the style written to the page never changes.
 */
export const freeze = (id: string, name: string, make: () => Record<string, string>): Record<string, string> => {
  const key = `${id}\u0000${name}`
  let style = frozen.get(key)
  if (style === undefined) {
    style = make()
    frozen.set(key, style)
  }
  return style
}

// -----------------------------------------------------------------------------
// overlays
// -----------------------------------------------------------------------------

export const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/**
 * Locks page scroll the way the originals do: `overflow: hidden` on the root,
 * and the scrollbar's width as padding so the page does not shift. Returns
 * the undo.
 */
export const lockScroll = (): (() => void) => {
  const root = document.documentElement
  const overflow = root.style.overflow
  const padding = root.style.paddingRight
  const gutter = window.innerWidth - root.clientWidth
  root.style.overflow = "hidden"
  if (gutter > 0) root.style.paddingRight = `${gutter}px`
  return () => {
    root.style.overflow = overflow
    root.style.paddingRight = padding
  }
}

/**
 * Makes everything outside the overlay inert: each sibling of the overlay and
 * of its ancestors, up to `body`. The originals portal to `body` and mute the
 * other children of `body`; the overlays here render in place, so what the
 * portal left out is the chain from `body` down to the overlay. Returns the undo.
 */
export const inertOthers = (shell: Element): (() => void) => {
  const muted: Array<Inertable> = []
  let node: Element = shell
  while (node.parentElement !== null) {
    const parent: HTMLElement = node.parentElement
    for (const sibling of Array.from(parent.children)) {
      if (sibling === node || !(sibling instanceof HTMLElement)) continue
      const element = sibling as Inertable
      if (element.inert) continue
      element.inert = true
      muted.push(element)
    }
    if (parent === document.body) break
    node = parent
  }
  return () => {
    for (const element of muted) element.inert = false
  }
}

/**
 * The Tab key inside a trap: wraps from the last focusable to the first and
 * back, and keeps focus on the panel when it holds nothing focusable.
 */
export const trapTab = (event: KeyboardEvent, panel: HTMLElement) => {
  const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE))
  if (nodes.length === 0) {
    event.preventDefault()
    panel.focus({ preventScroll: true })
    return
  }
  const first = nodes[0]
  const last = nodes[nodes.length - 1]
  const active = document.activeElement
  if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus()
  }
}

// -----------------------------------------------------------------------------
// pan
// -----------------------------------------------------------------------------

export interface Point {
  readonly x: number
  readonly y: number
}

export interface PanInfo {
  readonly point: Point
  readonly delta: Point
  readonly offset: Point
  /** Pixels per second over the last 100 ms. */
  readonly velocity: Point
}

export interface PanHandlers {
  /** The pointer went down. */
  readonly onSessionStart?: (info: PanInfo) => void
  /** The pointer moved 3 px from where it went down. */
  readonly onStart?: (info: PanInfo) => void
  readonly onMove?: (info: PanInfo) => void
  /** The pointer came up. `started` is false for a press that never moved. */
  readonly onSessionEnd?: (info: PanInfo, started: boolean) => void
  /** The press ended without a pan. */
  readonly resumeAnimation?: () => void
}

interface Timed extends Point {
  readonly timestamp: number
}

const velocityOf = (history: ReadonlyArray<Timed>, timeDelta: number): Point => {
  if (history.length < 2) return { x: 0, y: 0 }
  let i = history.length - 1
  let stamped: Timed | null = null
  const last = history[history.length - 1]
  while (i >= 0) {
    stamped = history[i]
    if (last.timestamp - stamped.timestamp > timeDelta * 1000) break
    i--
  }
  if (stamped === null) return { x: 0, y: 0 }
  if (stamped === history[0] && history.length > 2 && last.timestamp - stamped.timestamp > timeDelta * 1000 * 2) {
    stamped = history[1]
  }
  const time = (last.timestamp - stamped.timestamp) / 1000
  if (time === 0) return { x: 0, y: 0 }
  const x = (last.x - stamped.x) / time
  const y = (last.y - stamped.y) / time
  return { x: x === Infinity ? 0 : x, y: y === Infinity ? 0 : y }
}

/**
 * motion's `PanSession`, which `drag` and `useDragControls` run on: a press
 * becomes a pan after 3 px, positions are sampled once per frame, and the
 * velocity comes from the last 100 ms. Returns a function that ends the session.
 */
export const startPan = (origin: PointerEvent, handlers: PanHandlers): (() => void) | undefined => {
  const primary = origin.pointerType === "mouse"
    ? typeof origin.button !== "number" || origin.button <= 0
    : origin.isPrimary !== false
  if (!primary) return undefined
  let started = false
  let lastMove: PointerEvent | null = null
  let lastPoint: Point | null = null
  const history: Array<Timed> = [{ x: origin.pageX, y: origin.pageY, timestamp: frameData.timestamp }]
  const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })
  const info = (point: Point): PanInfo => ({
    point,
    delta: sub(point, history[history.length - 1]),
    offset: sub(point, history[0]),
    velocity: velocityOf(history, 0.1)
  })
  const updatePoint = () => {
    if (lastMove === null || lastPoint === null) return
    const current = info(lastPoint)
    const past = Math.hypot(current.offset.x, current.offset.y) >= 3
    if (!started && !past) return
    history.push({ ...current.point, timestamp: frameData.timestamp })
    if (!started) {
      handlers.onStart?.(current)
      started = true
    }
    handlers.onMove?.(current)
  }
  const onMove = (event: PointerEvent) => {
    lastMove = event
    lastPoint = { x: event.pageX, y: event.pageY }
    frame.update(updatePoint, true)
  }
  const end = () => {
    window.removeEventListener("pointermove", onMove, true)
    window.removeEventListener("pointerup", onUp, true)
    window.removeEventListener("pointercancel", onUp, true)
    cancelFrame(updatePoint)
  }
  const onUp = (event: PointerEvent) => {
    end()
    if (!started) handlers.resumeAnimation?.()
    if (lastMove === null || lastPoint === null) return
    const final = info(event.type === "pointercancel" ? lastPoint : { x: event.pageX, y: event.pageY })
    handlers.onSessionEnd?.(final, started)
  }
  handlers.onSessionStart?.(info({ x: origin.pageX, y: origin.pageY }))
  const options = { passive: true, capture: true } as const
  window.addEventListener("pointermove", onMove, options)
  window.addEventListener("pointerup", onUp, options)
  window.addEventListener("pointercancel", onUp, options)
  return end
}
