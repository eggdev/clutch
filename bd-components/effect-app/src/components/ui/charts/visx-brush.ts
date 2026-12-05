/**
 * The slice of `@visx/brush` that `ChartBrush` uses: the same state machine
 * (`BaseBrush`, `BrushHandle`, `BrushSelection`, `BrushOverlay`) and the same
 * SVG, over a Mount instead of React state and `@visx/drag`.
 *
 * React keeps the brush state in the component and re-renders on each change.
 * Here the Mount owns the state, applies the pointer events to it and sends
 * every new state to the chart (`BrushUpdated`), which keeps it in its model
 * (`ctx.brush`); the view draws from that. The chart then reports the
 * selection to the owner (`ChartBrush`'s `onSelectionChange`).
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import type { AnyH } from "./chart-context"
import { flat } from "./chart-keys"
import { ChartMessage } from "./chart-message"

const SAFE_PIXEL = 2

export type BrushDirection = "horizontal" | "vertical" | "both"
export type BrushingType = "select" | "move" | "left" | "right"

export interface Extent {
  x0: number
  x1: number
  y0: number
  y1: number
}

interface Point {
  x: number
  y: number
}

/** `BaseBrush`'s state. `pageOffset` is where the pointer was (page coordinates) when a window-driven drag began. */
export interface BrushState {
  start: Point
  end: Point
  extent: Extent
  bounds: Extent
  isBrushing: boolean
  brushingType: BrushingType | null
  activeHandle: string | null
  pageOffset: { pageX: number; pageY: number } | null
  /** Non-window mode: where the drag began (svg coordinates). */
  dragOrigin: Point | null
}

export interface BrushGeometry {
  width: number
  height: number
  direction: BrushDirection
  handleSize: number
  /** Plot margins subtracted from svg coordinates (visx `inheritedMargin`; zero unless `useWindowMoveEvents`). */
  marginLeft: number
  marginTop: number
  useWindowMoveEvents: boolean
}

/** The selection a brush reports: the dates between its edges (visx's `getDomainFromExtent`, with its 2px tolerance). */
export interface BrushSelection {
  start: Date
  end: Date
}

/** What the chart keeps for the brush (`ctx.brush`). */
export interface BrushModel {
  /** The size / initial position the state belongs to; a different one starts over (React remounts the visx brush). */
  key: string
  brush: BrushState
  pixelExtent: { x0: number; x1: number }
}

export const BRUSH_ID = "ChartBrush"

// -----------------------------------------------------------------------------
// Pure state machine
// -----------------------------------------------------------------------------

export const getExtent = (g: BrushGeometry, start: Partial<Point>, end: Partial<Point>): Extent => ({
  x0: g.direction === "vertical" ? 0 : Math.min(start.x || 0, end.x || 0),
  x1: g.direction === "vertical" ? g.width : Math.max(start.x || 0, end.x || 0),
  y0: g.direction === "horizontal" ? 0 : Math.min(start.y || 0, end.y || 0),
  y1: g.direction === "horizontal" ? g.height : Math.max(start.y || 0, end.y || 0)
})

const boundsOf = (g: BrushGeometry): Extent => ({ x0: 0, x1: g.width, y0: 0, y1: g.height })

/** `BaseBrush`'s constructor state. */
export function initialBrushState(g: BrushGeometry, initial: { x0: number; x1: number } | null): BrushState {
  const extent = initial
    ? getExtent(g, { x: initial.x0, y: 0 }, { x: initial.x1, y: g.height })
    : { x0: -1, x1: -1, y0: -1, y1: -1 }
  return {
    start: { x: Math.max(0, extent.x0), y: Math.max(0, extent.y0) },
    end: { x: Math.max(0, extent.x1), y: Math.max(0, extent.y1) },
    extent,
    bounds: boundsOf(g),
    isBrushing: false,
    brushingType: null,
    activeHandle: null,
    pageOffset: null,
    dragOrigin: null
  }
}

const idleState = (g: BrushGeometry): BrushState => ({
  start: { x: 0, y: 0 },
  end: { x: 0, y: 0 },
  extent: { x0: -1, x1: -1, y0: -1, y1: -1 },
  bounds: boundsOf(g),
  isBrushing: false,
  brushingType: null,
  activeHandle: null,
  pageOffset: null,
  dragOrigin: null
})

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/** `BaseBrush.handleDragStart`: a press on the overlay starts a new selection. `point` is in svg coordinates. */
export function beginSelect(
  g: BrushGeometry,
  state: BrushState,
  point: Point,
  page: { pageX: number; pageY: number }
): BrushState {
  const start = { x: point.x - g.marginLeft, y: point.y - g.marginTop }
  return {
    ...state,
    start,
    end: { ...start },
    extent: { x0: -1, x1: -1, y0: -1, y1: -1 },
    isBrushing: true,
    brushingType: "select",
    pageOffset: g.useWindowMoveEvents ? page : null,
    dragOrigin: g.useWindowMoveEvents ? null : point
  }
}

/** `BrushSelection.selectionDragStart` / `BrushHandle.handleDragStart`. */
export function beginTransform(
  g: BrushGeometry,
  state: BrushState,
  type: "move" | "left" | "right",
  point: Point,
  page: { pageX: number; pageY: number }
): BrushState {
  return {
    ...state,
    brushingType: type,
    isBrushing: true,
    pageOffset: page,
    dragOrigin: g.useWindowMoveEvents ? null : point
  }
}

/**
 * The window pointer move of a window-driven drag (`handleWindowPointerMove`),
 * or, without `useWindowMoveEvents`, the element drag move (`handleDragMove`
 * of the overlay, `BrushHandle` and `BrushSelection`) with `drag.dx` taken from
 * the pointer's travel since the press.
 */
export function dragTo(
  g: BrushGeometry,
  state: BrushState,
  pointer: { page: { pageX: number; pageY: number }; point: Point }
): BrushState {
  const type = state.brushingType
  if (!state.isBrushing || type === null) return state
  const windowMode = g.useWindowMoveEvents
  const origin = windowMode ? (state.pageOffset ?? { pageX: 0, pageY: 0 }) : null
  const offsetX = windowMode ? pointer.page.pageX - (origin?.pageX || 0) : pointer.point.x - (state.dragOrigin?.x ?? 0)
  const offsetY = windowMode ? pointer.page.pageY - (origin?.pageY || 0) : pointer.point.y - (state.dragOrigin?.y ?? 0)
  const { start, end, bounds } = state
  if (type === "left" || type === "right") {
    if (windowMode) {
      return {
        ...state,
        isBrushing: true,
        extent: {
          ...state.extent,
          ...getExtent(
            g,
            { x: type === "left" ? clamp(start.x + offsetX, bounds.x0, bounds.x1) : start.x, y: start.y },
            { x: type === "right" ? clamp(end.x + offsetX, bounds.x0, bounds.x1) : end.x, y: end.y }
          )
        }
      }
    }
    // `BrushHandle.handleDragMove`
    const xMax = Math.max(start.x, end.x)
    const xMin = Math.min(start.x, end.x)
    if (type === "right") {
      const move = xMax + offsetX
      return {
        ...state,
        activeHandle: type,
        extent: {
          ...state.extent,
          x0: Math.max(Math.min(move, start.x), bounds.x0),
          x1: Math.min(Math.max(move, start.x), bounds.x1)
        }
      }
    }
    const move = xMin + offsetX
    return {
      ...state,
      activeHandle: type,
      extent: { ...state.extent, x0: Math.min(move, end.x), x1: Math.max(move, end.x) }
    }
  }
  if (type === "move") {
    const validDx = offsetX > 0 ? Math.min(offsetX, bounds.x1 - end.x) : Math.max(offsetX, bounds.x0 - start.x)
    const validDy = offsetY > 0 ? Math.min(offsetY, bounds.y1 - end.y) : Math.max(offsetY, bounds.y0 - start.y)
    return {
      ...state,
      isBrushing: true,
      extent: {
        ...state.extent,
        x0: start.x + validDx,
        y0: start.y + validDy,
        x1: end.x + validDx,
        y1: end.y + validDy
      }
    }
  }
  // select
  if (windowMode) {
    const newEnd = {
      x: clamp(start.x + offsetX, bounds.x0, bounds.x1),
      y: clamp(start.y + offsetY, bounds.y0, bounds.y1)
    }
    return { ...state, end: newEnd, extent: getExtent(g, start, newEnd) }
  }
  const newEnd = { x: start.x + offsetX, y: start.y + offsetY }
  return { ...state, end: newEnd, extent: getExtent(g, start, newEnd) }
}

/**
 * The end of a drag (`handleWindowPointerUp`, or the element `dragEnd`s).
 * `commit` is the state `onBrushEnd` hears.
 */
export function endDrag(state: BrushState): BrushState {
  const { extent } = state
  const type = state.brushingType
  if (type === "select") {
    return {
      ...state,
      start: { x: Math.min(extent.x0, extent.x1), y: Math.min(extent.y0, extent.y0) },
      end: { x: Math.max(extent.x0, extent.x1), y: Math.max(extent.y0, extent.y1) },
      activeHandle: null,
      isBrushing: false,
      brushingType: null,
      dragOrigin: null
    }
  }
  return {
    ...state,
    start: { x: Math.min(extent.x0, extent.x1), y: Math.min(extent.y0, extent.y1) },
    end: { x: Math.max(extent.x0, extent.x1), y: Math.max(extent.y0, extent.y1) },
    activeHandle: null,
    isBrushing: false,
    brushingType: null,
    dragOrigin: null
  }
}

export const resetBrush = idleState

// -----------------------------------------------------------------------------
// Extent <-> domain (visx `Brush.convertRangeToDomain`, `ChartBrush`'s conversions)
// -----------------------------------------------------------------------------

export interface XDomain {
  /** ms */
  min: number
  max: number
  width: number
}

const invert = (d: XDomain, px: number): number => (d.width === 0 ? d.min : d.min + (px / d.width) * (d.max - d.min))
const forward = (d: XDomain, t: number): number => (d.max === d.min ? 0 : ((t - d.min) / (d.max - d.min)) * d.width)

/** `Brush.handleChange`: the bounds the owner's `onChange` hears, or `null` for a brush with no selection. */
export function extentBounds(extent: Extent, d: XDomain): { x0: number; x1: number } | null {
  if (extent.x0 === undefined || extent.x0 < 0) return null
  const x0 = extent.x0 || 0
  const x1 = extent.x1 || 0
  const invertedStart = invert(d, x0 + (x0 < x1 ? -SAFE_PIXEL : SAFE_PIXEL))
  const invertedEnd = invert(d, x1 + (x1 < x0 ? -SAFE_PIXEL : SAFE_PIXEL))
  return { x0: Math.min(invertedStart, invertedEnd) || 0, x1: Math.max(invertedStart, invertedEnd) || 0 }
}

/** `ChartBrush.boundsToSelection`. */
export function boundsToSelection(bounds: { x0: number; x1: number } | null): BrushSelection | null {
  if (!bounds) return null
  const start = new Date(bounds.x0)
  const end = new Date(bounds.x1)
  if (start.getTime() === end.getTime()) return null
  return { start: start < end ? start : end, end: end > start ? end : start }
}

/** `ChartBrushInner.boundsToPixelExtent`: where the pills sit for these bounds, or `null` to keep the last ones. */
export function boundsToPixelExtent(
  bounds: { x0: number; x1: number } | null,
  d: XDomain
): { x0: number; x1: number } | null {
  if (!bounds) return null
  const start = bounds.x0
  const end = bounds.x1
  const x0 = Math.max(0, forward(d, start < end ? start : end))
  const x1 = Math.min(d.width, forward(d, end > start ? end : start))
  if (x1 <= x0) return null
  return { x0, x1 }
}

// -----------------------------------------------------------------------------
// The Mount
// -----------------------------------------------------------------------------

const BrushMountArgFields = {
  key: Schema.String,
  width: Schema.Number,
  height: Schema.Number,
  direction: Schema.String,
  handleSize: Schema.Number,
  marginLeft: Schema.Number,
  marginTop: Schema.Number,
  useWindowMoveEvents: Schema.Boolean,
  domainMin: Schema.Number,
  domainMax: Schema.Number,
  hasInitial: Schema.Boolean,
  initialX0: Schema.Number,
  initialX1: Schema.Number
}

export interface BrushMountArgs {
  key: string
  width: number
  height: number
  direction: string
  handleSize: number
  marginLeft: number
  marginTop: number
  useWindowMoveEvents: boolean
  domainMin: number
  domainMax: number
  hasInitial: boolean
  initialX0: number
  initialX1: number
}

export const geometryOf = (a: BrushMountArgs): BrushGeometry => ({
  width: a.width,
  height: a.height,
  direction: a.direction as BrushDirection,
  handleSize: a.handleSize,
  marginLeft: a.useWindowMoveEvents ? a.marginLeft : 0,
  marginTop: a.useWindowMoveEvents ? a.marginTop : 0,
  useWindowMoveEvents: a.useWindowMoveEvents
})

const domainOf = (a: BrushMountArgs): XDomain => ({ min: a.domainMin, max: a.domainMax, width: a.width })

export const initialPixelExtent = (a: BrushMountArgs) => ({
  x0: a.hasInitial ? a.initialX0 : 0,
  x1: a.hasInitial ? a.initialX1 : a.width
})

export const initialBrushModel = (a: BrushMountArgs): BrushModel => ({
  key: a.key,
  brush: initialBrushState(geometryOf(a), a.hasInitial ? { x0: a.initialX0, x1: a.initialX1 } : null),
  pixelExtent: initialPixelExtent(a)
})

const pagePoint = (e: MouseEvent) => ({ pageX: e.pageX, pageY: e.pageY })

/** `localPoint(event)`: the pointer in the owner `<svg>`'s coordinates. */
function localPoint(node: SVGGraphicsElement, e: MouseEvent): Point {
  const svg = node.ownerSVGElement
  const ctm = svg?.getScreenCTM()
  if (svg && ctm) {
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    return { x: point.x, y: point.y }
  }
  return { x: 0, y: 0 }
}

const handleOf = (target: EventTarget | null): "overlay" | "selection" | "left" | "right" | null => {
  if (!(target instanceof Element)) return null
  const cl = target.classList
  if (cl.contains("visx-brush-overlay")) return "overlay"
  if (cl.contains("visx-brush-selection")) return "selection"
  if (cl.contains("visx-brush-handle-left")) return "left"
  if (cl.contains("visx-brush-handle-right")) return "right"
  return null
}

/**
 * Pointer input of the brush, on its root `<g>`: presses on the overlay, the
 * selection and the handles start a drag; the drag follows the window's mouse
 * (`useWindowMoveEvents`, debounced by 1ms like visx) or the pointer events.
 */
export const BrushMount = Mount.makeStream(
  "ChartBrush",
  { args: BrushMountArgFields },
  (node: SVGGElement, initialArgs: BrushMountArgs, changes) =>
    Stream.callback<ChartMessage>(
      Effect.fnUntraced(function*(queue) {
        let args = initialArgs
        let model = initialBrushModel(args)
        let moveTimer: ReturnType<typeof setTimeout> | undefined

        const publish = (selections: Array<BrushSelection | null>) =>
          Queue.offerUnsafe(queue, ChartMessage.BrushUpdated({ id: BRUSH_ID, state: model, selections }))

        /** `updateBrush`'s `onChange`, as `ChartBrush` handles it: pixel extent first, then the owner. */
        const changed = (brush: BrushState, ended: BrushState | null): Array<BrushSelection | null> => {
          const d = domainOf(args)
          const selections: Array<BrushSelection | null> = []
          let pixelExtent = model.pixelExtent
          const hear = (extent: Extent) => {
            const bounds = extentBounds(extent, d)
            const pixels = boundsToPixelExtent(bounds, d)
            if (pixels) pixelExtent = pixels
            selections.push(boundsToSelection(bounds))
          }
          if (ended) hear(ended.extent) // onBrushEnd
          hear(brush.extent) // onChange
          model = { ...model, brush, pixelExtent }
          return selections
        }
        const update = (brush: BrushState) => publish(changed(brush, null))

        /**
         * What a press at this pointer hits according to the mount's own state.
         * The DOM only shows a new selection after the chart re-renders from
         * `BrushUpdated`, so a press right after a release still lands on the
         * overlay; React's visx re-renders synchronously and hits the
         * selection. Handles sit on top of the selection, as drawn.
         */
        const hitFromState = (e: PointerEvent): "selection" | "left" | "right" | null => {
          const { extent } = model.brush
          if (model.brush.isBrushing || extent.x0 < 0 || extent.x1 < 0) return null
          const ctm = node.getScreenCTM()
          if (!ctm) return null
          const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
          const g = geometryOf(args)
          const half = g.handleSize / 2
          const x0 = Math.min(extent.x0, extent.x1)
          const x1 = Math.max(extent.x0, extent.x1)
          if (local.y < 0 || local.y > g.height) return null
          if (local.x >= x1 - half && local.x <= x1 + half) return "right"
          if (local.x >= x0 - half && local.x <= x0 + half) return "left"
          if (local.x >= x0 && local.x <= x1) return "selection"
          return null
        }

        const onPointerDown = (e: PointerEvent) => {
          const g = geometryOf(args)
          let which = handleOf(e.target)
          if (which === null) return
          if (which === "overlay") which = hitFromState(e) ?? which
          const point = localPoint(node, e)
          if (which === "overlay") {
            update(beginSelect(g, model.brush, point, pagePoint(e)))
          } else {
            update(beginTransform(g, model.brush, which === "selection" ? "move" : which, point, pagePoint(e)))
          }
        }
        const onDoubleClick = (e: MouseEvent) => {
          if (handleOf(e.target) !== "overlay") return
          update(resetBrush(geometryOf(args)))
        }

        const move = (e: MouseEvent) => {
          const g = geometryOf(args)
          if (!model.brush.isBrushing) return
          update(dragTo(g, model.brush, { page: pagePoint(e), point: localPoint(node, e) }))
        }
        const onWindowMove = (e: MouseEvent) => {
          if (!args.useWindowMoveEvents) return
          if (moveTimer !== undefined) clearTimeout(moveTimer)
          moveTimer = setTimeout(() => move(e), 1)
        }
        const onElementMove = (e: PointerEvent) => {
          if (args.useWindowMoveEvents) return
          move(e)
        }
        const up = () => {
          if (model.brush.brushingType === null) return
          if (moveTimer !== undefined) clearTimeout(moveTimer)
          moveTimer = undefined
          const ended = endDrag(model.brush)
          publish(changed(ended, ended))
        }
        const onWindowUp = () => {
          if (args.useWindowMoveEvents) up()
        }
        const onElementUp = () => {
          if (!args.useWindowMoveEvents) up()
        }

        yield* Effect.acquireRelease(
          Effect.sync(() => {
            node.addEventListener("pointerdown", onPointerDown)
            node.addEventListener("dblclick", onDoubleClick)
            window.addEventListener("mouseup", onWindowUp)
            window.addEventListener("mousemove", onWindowMove)
            window.addEventListener("pointermove", onElementMove)
            window.addEventListener("pointerup", onElementUp)
          }),
          () =>
            Effect.sync(() => {
              if (moveTimer !== undefined) clearTimeout(moveTimer)
              node.removeEventListener("pointerdown", onPointerDown)
              node.removeEventListener("dblclick", onDoubleClick)
              window.removeEventListener("mouseup", onWindowUp)
              window.removeEventListener("mousemove", onWindowMove)
              window.removeEventListener("pointermove", onElementMove)
              window.removeEventListener("pointerup", onElementUp)
            })
        )
        yield* Stream.runForEach(changes, (next: BrushMountArgs) =>
          Effect.sync(() => {
            if (next.key !== args.key) {
              // `key={`brush-${innerWidth}-${innerHeight}`}`: a new size starts a new brush.
              if (moveTimer !== undefined) clearTimeout(moveTimer)
              moveTimer = undefined
              args = next
              model = initialBrushModel(args)
              return
            }
            args = next
          })
        )
      })
    )
)

// -----------------------------------------------------------------------------
// The SVG (`BaseBrush.render`)
// -----------------------------------------------------------------------------

/** `selectedBoxStyle`: the SVG presentation attributes of the selection rect. */
export interface BrushBoxStyle {
  fill?: string
  fillOpacity?: number | string
  stroke?: string
  strokeWidth?: number | string
  strokeOpacity?: number | string
}

const boxAttrs = (style: BrushBoxStyle): Record<string, string> => {
  const out: Record<string, string> = {}
  if (style.fill !== undefined) out["fill"] = style.fill
  if (style.fillOpacity !== undefined) out["fill-opacity"] = String(style.fillOpacity)
  if (style.stroke !== undefined) out["stroke"] = style.stroke
  if (style.strokeWidth !== undefined) out["stroke-width"] = String(style.strokeWidth)
  if (style.strokeOpacity !== undefined) out["stroke-opacity"] = String(style.strokeOpacity)
  return out
}

/** The handle `<rect>` `renderChartBrushHandle` draws: an invisible hit target with the stage's height. */
function handleRect(h: AnyH, type: "left" | "right", x: number, y: number, width: number, height: number) {
  const cursor = "ew-resize"
  return h.rect
    .attrs({
      class: `visx-brush-handle-${type}`,
      fill: "transparent",
      height: String(height),
      style: `cursor:${cursor}`,
      width: String(width),
      x: String(x),
      y: String(y)
    })
    .key(`handle-rect-${type}`)
}

export interface BrushViewOptions {
  state: BrushState
  width: number
  height: number
  handleSize: number
  boxStyle: BrushBoxStyle
  useWindowMoveEvents: boolean
}

/** The brush `<g class="visx-group visx-brush">`: overlay, selection and the two handles. */
export function brushGroup(h: AnyH, o: BrushViewOptions) {
  const { state, width, height, handleSize, boxStyle } = o
  const { extent } = state
  const type = state.brushingType
  const brushWidth = Math.max(Math.max(extent.x0, extent.x1) - Math.min(extent.x0, extent.x1), 0)
  const brushHeight = Math.max(Math.max(extent.y0, extent.y1) - Math.min(extent.y0, extent.y1), 0)
  const offset = handleSize / 2
  const stage = (key: string, cursor?: string) =>
    h.rect
      .attrs({ fill: "transparent", height: String(height), width: String(width), ...(cursor ? { style: `cursor:${cursor}` } : {}) })
      .key(key)
  const drag = (key: string) => h.rect.attrs({ fill: "transparent", height: String(height), width: String(width) }).key(key)

  const handleAt = (which: "left" | "right") => {
    const x = (which === "right" ? extent.x1 : extent.x0) - offset
    const dragging = type === which
    return [
      // @visx/drag's capture rect while the handle is dragged.
      dragging ? drag(`capture-${which}`) : null,
      h.g
        .key(`handle-${which}`)
        .children(
          dragging ? stage(`dragging-${which}`, "ew-resize") : null,
          h.g.key(`handle-g-${which}`).children(handleRect(h, which, x, extent.y0 - offset, handleSize, height))
        )
    ]
  }

  const selecting = type === "select"
  const moving = type === "move"
  const idle = state.isBrushing || state.activeHandle !== null
  return h.g
    .attrs({ class: "visx-group visx-brush", transform: "translate(0, 0)" })
    .children(
      flat([
      selecting ? drag("capture-overlay") : null,
      h.rect
        .attrs({
          class: "visx-bar visx-brush-overlay",
          fill: "transparent",
          height: String(height),
          style: "cursor:crosshair",
          width: String(width),
          x: "0",
          y: "0"
        })
        .key("overlay"),
      moving
        ? h.rect.attrs({ fill: "transparent", height: String(brushHeight), width: String(brushWidth) }).key("capture-selection")
        : null,
      h.g
        .key("selection")
        .children(
          moving ? stage("dragging-selection", "move") : null,
          h.rect
            .attrs({
              ...boxAttrs(boxStyle),
              class: "visx-brush-selection",
              height: String(brushHeight),
              style: `pointer-events:${idle ? "none" : "all"};cursor:move`,
              width: String(brushWidth),
              x: String(Math.min(extent.x0, extent.x1)),
              y: String(Math.min(extent.y0, extent.y1))
            })
            .key("selection-rect")
        ),
      handleAt("right"),
      handleAt("left")
      ])
    )
}
