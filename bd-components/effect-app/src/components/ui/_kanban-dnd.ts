/**
 * Private engine for ix-kanban: what `@dnd-kit/core` and `@dnd-kit/sortable`
 * do for the original, without React.
 *
 * - Sensors: `MouseSensor` (distance 10), `TouchSensor` (delay 250,
 *   tolerance 5) and `KeyboardSensor` (Space / Enter start, arrows move with
 *   `sortableKeyboardCoordinates`, Space / Enter / Tab drop, Escape cancels).
 * - Collision detection: `pointerWithin`, `closestCenter`, `closestCorners`,
 *   `rectIntersection`, and the Kanban's own `collisionDetection`.
 * - Sortable: the `verticalListSortingStrategy` / `rectSortingStrategy`
 *   displacement of each sortable, `useDerivedTransform`'s FLIP when the
 *   layout changes, `defaultAnimateLayoutChanges`, and the transition
 *   `transform 200ms ease`.
 * - `DragOverlay`: a fixed clone positioned by `translate3d`, the 250ms
 *   `ease` drop animation to the active node's rect, and the 0.4 opacity the
 *   active node keeps while it runs.
 * - Accessibility: the announcements of `defaultAnnouncements`, and
 *   `RestoreFocus` after a keyboard drag.
 *
 * Not reproduced: auto-scroll, scroll compensation, modifiers, `cancelDrop`.
 *
 * The engine works on the DOM. It reads the board from `data-slot` /
 * `data-value` attributes and from `data-dnd-handle` (the element that owns
 * the sensors' listeners), and it writes `transform` / `transition` inline on
 * the sortables and on the overlay (`data-dnd-overlay`). The view never
 * writes `style` for those elements, so a render never undoes it.
 */

export type Layout = ReadonlyArray<readonly [string, ReadonlyArray<string>]>

export interface EngineOptions {
  readonly restoreOnCancel: boolean
  readonly hasMove: boolean
  readonly hasCommit: boolean
}

export interface MoveInfo {
  readonly activeContainer: string
  readonly activeIndex: number
  readonly overContainer: string
  readonly overIndex: number
}

export interface CommitInfo extends MoveInfo {
  readonly kind: "item" | "column"
  readonly previous: Layout
}

export interface EngineHooks {
  /** A drag started: the owner renders the overlay with this first-paint style. */
  readonly started: (info: { readonly id: string; readonly variant: "column" | "item"; readonly style: string }) => void
  /** The drag ended or was cancelled (`activeId` becomes null). */
  readonly ended: () => void
  /** The drop animation finished: the owner stops rendering the overlay. */
  readonly overlayGone: () => void
  readonly announce: (text: string) => void
  /** Every live reorder (`onValueChange`). */
  readonly valueChange: (layout: Layout) => void
  readonly move: (info: MoveInfo) => void
  readonly commit: (layout: Layout, info: CommitInfo) => void
  readonly dragStart: (id: string) => void
  readonly dragEnd: (id: string, over: string | null) => void
  readonly dragCancel: (id: string) => void
}

export interface Engine {
  readonly update: (layout: Layout, options: EngineOptions) => void
  readonly destroy: () => void
}

// -----------------------------------------------------------------------------
// Geometry
// -----------------------------------------------------------------------------

interface Rect {
  readonly top: number
  readonly left: number
  readonly width: number
  readonly height: number
  readonly right: number
  readonly bottom: number
}

interface Point {
  readonly x: number
  readonly y: number
}

interface Transform {
  readonly x: number
  readonly y: number
  readonly scaleX: number
  readonly scaleY: number
}

const parseTransform = (transform: string): Transform | null => {
  if (transform.startsWith("matrix3d(")) {
    const a = transform.slice(9, -1).split(/, /)
    return { x: +a[12]!, y: +a[13]!, scaleX: +a[0]!, scaleY: +a[5]! }
  }
  if (transform.startsWith("matrix(")) {
    const a = transform.slice(7, -1).split(/, /)
    return { x: +a[4]!, y: +a[5]!, scaleX: +a[0]!, scaleY: +a[3]! }
  }
  return null
}

const inverseTransform = (rect: Rect, transform: string, transformOrigin: string): Rect => {
  const parsed = parseTransform(transform)
  if (parsed === null) return rect
  const { scaleX, scaleY, x: translateX, y: translateY } = parsed
  const x = rect.left - translateX - (1 - scaleX) * parseFloat(transformOrigin)
  const y = rect.top - translateY - (1 - scaleY) * parseFloat(transformOrigin.slice(transformOrigin.indexOf(" ") + 1))
  const w = scaleX ? rect.width / scaleX : rect.width
  const h = scaleY ? rect.height / scaleY : rect.height
  return { width: w, height: h, top: y, right: x + w, bottom: y + h, left: x }
}

/** `getClientRect` and, with `ignoreTransform`, `getTransformAgnosticClientRect`. */
const clientRect = (element: Element, ignoreTransform: boolean): Rect => {
  let rect: Rect = element.getBoundingClientRect()
  if (ignoreTransform) {
    const { transform, transformOrigin } = getComputedStyle(element)
    if (transform) rect = inverseTransform(rect, transform, transformOrigin)
  }
  const { top, left, width, height, bottom, right } = rect
  return { top, left, width, height, bottom, right }
}

const adjustedRect = (rect: Rect, delta: Point): Rect => ({
  top: rect.top + delta.y,
  bottom: rect.bottom + delta.y,
  left: rect.left + delta.x,
  right: rect.right + delta.x,
  width: rect.width,
  height: rect.height
})

const cssTransform = (t: Transform): string =>
  `translate3d(${t.x ? Math.round(t.x) : 0}px, ${t.y ? Math.round(t.y) : 0}px, 0) scaleX(${t.scaleX}) scaleY(${t.scaleY})`

const DISABLED_TRANSITION = "transform 0ms linear"
const SORT_TRANSITION = "transform 200ms ease"
const OVERLAY_KEYBOARD_TRANSITION = "transform 250ms ease"
const IDENTITY: Transform = { x: 0, y: 0, scaleX: 1, scaleY: 1 }

// -----------------------------------------------------------------------------
// Collision detection
// -----------------------------------------------------------------------------

interface Collision {
  readonly id: string
  readonly value: number
}

interface DetectionArgs {
  readonly collisionRect: Rect
  readonly droppableRects: ReadonlyMap<string, Rect>
  readonly containers: ReadonlyArray<string>
  readonly pointer: Point | null
}

const distance = (a: Point, b: Point) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)

const corners = (r: Rect): Array<Point> => [
  { x: r.left, y: r.top },
  { x: r.left + r.width, y: r.top },
  { x: r.left, y: r.top + r.height },
  { x: r.left + r.width, y: r.top + r.height }
]

const center = (r: Rect): Point => ({ x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 })

const closestCenter = ({ collisionRect, droppableRects, containers }: DetectionArgs): Array<Collision> => {
  const c = center(collisionRect)
  const out: Array<Collision> = []
  for (const id of containers) {
    const rect = droppableRects.get(id)
    if (rect) out.push({ id, value: distance(center(rect), c) })
  }
  return out.sort((a, b) => a.value - b.value)
}

const closestCorners = ({ collisionRect, droppableRects, containers }: DetectionArgs): Array<Collision> => {
  const mine = corners(collisionRect)
  const out: Array<Collision> = []
  for (const id of containers) {
    const rect = droppableRects.get(id)
    if (rect) {
      const theirs = corners(rect)
      const sum = mine.reduce((acc, corner, i) => acc + distance(theirs[i]!, corner), 0)
      out.push({ id, value: Number((sum / 4).toFixed(4)) })
    }
  }
  return out.sort((a, b) => a.value - b.value)
}

const intersectionRatio = (entry: Rect, target: Rect): number => {
  const top = Math.max(target.top, entry.top)
  const left = Math.max(target.left, entry.left)
  const right = Math.min(target.left + target.width, entry.left + entry.width)
  const bottom = Math.min(target.top + target.height, entry.top + entry.height)
  const width = right - left
  const height = bottom - top
  if (left < right && top < bottom) {
    const targetArea = target.width * target.height
    const entryArea = entry.width * entry.height
    const area = width * height
    return Number((area / (targetArea + entryArea - area)).toFixed(4))
  }
  return 0
}

const rectIntersection = ({ collisionRect, droppableRects, containers }: DetectionArgs): Array<Collision> => {
  const out: Array<Collision> = []
  for (const id of containers) {
    const rect = droppableRects.get(id)
    if (rect) {
      const ratio = intersectionRatio(rect, collisionRect)
      if (ratio > 0) out.push({ id, value: ratio })
    }
  }
  return out.sort((a, b) => b.value - a.value)
}

const pointerWithin = ({ droppableRects, containers, pointer }: DetectionArgs): Array<Collision> => {
  if (pointer === null) return []
  const out: Array<Collision> = []
  for (const id of containers) {
    const rect = droppableRects.get(id)
    if (rect && rect.top <= pointer.y && pointer.y <= rect.bottom && rect.left <= pointer.x && pointer.x <= rect.right) {
      const sum = corners(rect).reduce((acc, corner) => acc + distance(pointer, corner), 0)
      out.push({ id, value: Number((sum / 4).toFixed(4)) })
    }
  }
  return out.sort((a, b) => a.value - b.value)
}

// -----------------------------------------------------------------------------
// Sortable strategies
// -----------------------------------------------------------------------------

const arrayMove = <T>(array: ReadonlyArray<T>, from: number, to: number): Array<T> => {
  const next = array.slice()
  next.splice(to < 0 ? next.length + to : to, 0, next.splice(from, 1)[0] as T)
  return next
}

interface StrategyArgs {
  readonly rects: ReadonlyArray<Rect | undefined>
  readonly activeNodeRect: Rect | null
  readonly activeIndex: number
  readonly overIndex: number
  readonly index: number
}

const itemGap = (rects: ReadonlyArray<Rect | undefined>, index: number, activeIndex: number): number => {
  const current = rects[index]
  const previous = rects[index - 1]
  const next = rects[index + 1]
  if (!current) return 0
  if (activeIndex < index) {
    return previous
      ? current.top - (previous.top + previous.height)
      : next
      ? next.top - (current.top + current.height)
      : 0
  }
  return next
    ? next.top - (current.top + current.height)
    : previous
    ? current.top - (previous.top + previous.height)
    : 0
}

const verticalStrategy = ({ activeIndex, activeNodeRect: fallback, index, rects, overIndex }: StrategyArgs): Transform | null => {
  const activeNodeRect = rects[activeIndex] ?? fallback
  if (!activeNodeRect) return null
  if (index === activeIndex) {
    const overRect = rects[overIndex]
    if (!overRect) return null
    return {
      x: 0,
      y: activeIndex < overIndex
        ? overRect.top + overRect.height - (activeNodeRect.top + activeNodeRect.height)
        : overRect.top - activeNodeRect.top,
      scaleX: 1,
      scaleY: 1
    }
  }
  const gap = itemGap(rects, index, activeIndex)
  if (index > activeIndex && index <= overIndex) return { x: 0, y: -activeNodeRect.height - gap, scaleX: 1, scaleY: 1 }
  if (index < activeIndex && index >= overIndex) return { x: 0, y: activeNodeRect.height + gap, scaleX: 1, scaleY: 1 }
  return { x: 0, y: 0, scaleX: 1, scaleY: 1 }
}

const rectStrategy = ({ rects, activeIndex, overIndex, index }: StrategyArgs): Transform | null => {
  const newRects = arrayMove(rects, overIndex, activeIndex)
  const oldRect = rects[index]
  const newRect = newRects[index]
  if (!newRect || !oldRect) return null
  return {
    x: newRect.left - oldRect.left,
    y: newRect.top - oldRect.top,
    scaleX: newRect.width / oldRect.width,
    scaleY: newRect.height / oldRect.height
  }
}

// -----------------------------------------------------------------------------
// The engine
// -----------------------------------------------------------------------------

const BOARD = "\u0000board"

interface Entry {
  readonly id: string
  readonly kind: "column" | "item"
  /** The sortable context: the board for columns, the column's id for items. */
  readonly ctx: string
  readonly index: number
  readonly node: HTMLElement
  /** `previous.current.newIndex`: where the sortable was last projected to. */
  projected: number
}

interface Drag {
  readonly id: string
  readonly variant: "column" | "item"
  readonly activator: "pointer" | "keyboard"
  readonly startTarget: Element
  /** Where the sensor was activated (null for the keyboard). */
  readonly initial: Point | null
  /** The overlay's rect at the start, untransformed. */
  readonly base: Rect
  readonly activeRect: Rect
  translate: Point
  over: string | null
  reference: Point | null
}

interface Origin {
  readonly layout: Layout
  readonly container: string | undefined
  readonly index: number
}

type Sensor = { readonly cancel: () => void }

const KEY_SPACE = "Space"
const KEY_ENTER = "Enter"
const KEY_ESC = "Escape"
const KEY_TAB = "Tab"
const KEY_START = [KEY_SPACE, KEY_ENTER]
const KEY_END = [KEY_SPACE, KEY_ENTER, KEY_TAB]
const FOCUSABLE = "a[href],button,input,select,textarea,[tabindex]:not([tabindex='-1']),[contenteditable='true']"

const slotOf = (node: Element) => node.getAttribute("data-slot")
const inOverlay = (node: Element) => node.closest("[data-dnd-overlay]") !== null

export const createEngine = (
  root: HTMLElement,
  initialLayout: Layout,
  initialOptions: EngineOptions,
  hooks: EngineHooks
): Engine => {
  let layout: Layout = initialLayout
  let options = initialOptions
  let entries = new Map<string, Entry>()
  let rects = new Map<string, Rect>()
  let drag: Drag | null = null
  let sensor: Sensor | null = null
  let pending = false
  let dropWaiting: { readonly id: string; readonly keyboard: boolean; readonly target: Element } | null = null
  let origin: Origin | null = null
  let lastOver: string | null = null
  let overlay: HTMLElement | null = null
  let destroyed = false

  const columnIds = () => layout.map(([id]) => id)
  const isColumn = (id: string) => layout.some(([column]) => column === id)
  const itemsOf = (column: string): ReadonlyArray<string> => layout.find(([id]) => id === column)?.[1] ?? []
  const findContainer = (id: string): string | undefined =>
    isColumn(id) ? id : layout.find(([, items]) => items.includes(id))?.[0]
  const ctxItems = (ctx: string): ReadonlyArray<string> => (ctx === BOARD ? columnIds() : itemsOf(ctx))

  // ---------------------------------------------------------------------------
  // The board in the DOM
  // ---------------------------------------------------------------------------

  const find = (slot: string, id: string): HTMLElement | null => {
    for (const node of root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`)) {
      if (node.getAttribute("data-value") === id && !inOverlay(node)) return node
    }
    return null
  }

  const scan = (): Map<string, Entry> => {
    const next = new Map<string, Entry>()
    layout.forEach(([column, items], index) => {
      const node = find("kanban-column", column)
      if (node) {
        const before = entries.get(column)
        next.set(column, {
          id: column,
          kind: "column",
          ctx: BOARD,
          index,
          node,
          projected: before && before.node === node ? before.projected : index
        })
      }
      items.forEach((id, i) => {
        const itemNode = find("kanban-item", id)
        if (!itemNode) return
        const before = entries.get(id)
        next.set(id, {
          id,
          kind: "item",
          ctx: column,
          index: i,
          node: itemNode,
          projected: before && before.node === itemNode && before.ctx === column ? before.projected : i
        })
      })
    })
    return next
  }

  const measureAll = () => {
    rects = new Map()
    for (const [id, entry] of entries) rects.set(id, clientRect(entry.node, true))
  }

  const ctxOrder = (): ReadonlyArray<string> => [BOARD, ...columnIds()]

  // ---------------------------------------------------------------------------
  // Sortable transforms
  // ---------------------------------------------------------------------------

  const writeStyle = (node: HTMLElement, transform: Transform | null, transition: string | undefined) => {
    const t = transform ? cssTransform(transform) : ""
    const tr = transition ?? ""
    if (node.style.transform !== t) node.style.transform = t
    if (node.style.transition !== tr) node.style.transition = tr
  }

  /**
   * `useSortable`, for every sortable: the strategy's displacement while
   * sorting, a derived (FLIP) transform when the layout just changed, and the
   * transition each one takes. `changed` holds the contexts whose items
   * changed in this render; `derived` the FLIP starts.
   */
  const sync = (changed: ReadonlySet<string> = new Set(), derived: ReadonlyMap<string, Transform> = new Map()) => {
    const sorting = drag !== null
    for (const ctx of ctxOrder()) {
      const ids = ctxItems(ctx)
      const activeIndex = drag ? ids.indexOf(drag.id) : -1
      const overIndex = drag && drag.over !== null ? ids.indexOf(drag.over) : -1
      const itemsChanged = changed.has(ctx)
      const disableTransforms = (overIndex !== -1 && activeIndex === -1) || itemsChanged
      const sorted = ids.map((id) => rects.get(id))
      const strategy = ctx === BOARD ? rectStrategy : verticalStrategy
      ids.forEach((id, index) => {
        const entry = entries.get(id)
        if (!entry) return
        const displace = sorting && !disableTransforms && activeIndex >= 0 && overIndex >= 0
        const final = displace
          ? strategy({ rects: sorted, activeNodeRect: drag?.activeRect ?? null, activeIndex, overIndex, index })
          : null
        const newIndex = activeIndex >= 0 && overIndex >= 0 ? arrayMove(ids, activeIndex, overIndex).indexOf(id) : index
        const previousNew = entry.projected
        // defaultAnimateLayoutChanges, with `wasDragging: true`.
        const animate = itemsChanged && index === previousNew ? false : sorting ? true : previousNew !== index
        const own = derived.get(id) ?? null
        const transform = own ?? final
        const transition = own !== null || (itemsChanged && previousNew === index)
          ? DISABLED_TRANSITION
          : sorting || animate
          ? SORT_TRANSITION
          : undefined
        writeStyle(entry.node, transform, transition)
        if (sorting && previousNew !== newIndex) entry.projected = newIndex
      })
    }
  }

  // ---------------------------------------------------------------------------
  // Overlay
  // ---------------------------------------------------------------------------

  const getOverlay = (): HTMLElement | null => {
    if (overlay !== null && overlay.isConnected) return overlay
    overlay = root.querySelector<HTMLElement>("[data-dnd-overlay]")
    return overlay
  }

  const applyOverlay = () => {
    if (drag === null) return
    const node = getOverlay()
    if (node === null) return
    const t = cssTransform({ ...IDENTITY, x: drag.translate.x, y: drag.translate.y })
    if (node.style.transform !== t) node.style.transform = t
  }

  const watcher = new MutationObserver(() => applyOverlay())
  watcher.observe(root, { childList: true, subtree: true })

  const runDrop = (id: string, keyboard: boolean, target: Element) => {
    const node = getOverlay()
    const entry = entries.get(id)
    const finish = () => {
      overlay = null
      hooks.overlayGone()
      if (keyboard) restoreFocus(id, target)
    }
    if (node === null || !entry) {
      finish()
      return
    }
    const parsed = parseTransform(getComputedStyle(node).transform)
    if (parsed === null) {
      finish()
      return
    }
    const activeRect = clientRect(entry.node, true)
    const overlayRect = clientRect(node, false)
    const delta = { x: overlayRect.left - activeRect.left, y: overlayRect.top - activeRect.top }
    const final: Transform = {
      x: parsed.x - delta.x,
      y: parsed.y - delta.y,
      scaleX: parsed.scaleX !== 1 ? (activeRect.width * parsed.scaleX) / overlayRect.width : 1,
      scaleY: parsed.scaleY !== 1 ? (activeRect.height * parsed.scaleY) / overlayRect.height : 1
    }
    const keyframes = [{ transform: cssTransform(parsed) }, { transform: cssTransform(final) }]
    if (JSON.stringify(keyframes[0]) === JSON.stringify(keyframes[1])) {
      queueMicrotask(finish)
      return
    }
    // defaultDropAnimationSideEffects({ styles: { active: { opacity: "0.4" } } })
    const previousOpacity = entry.node.style.getPropertyValue("opacity")
    entry.node.style.setProperty("opacity", "0.4")
    const animation = node.animate(keyframes, { duration: 250, easing: "ease", fill: "forwards" })
    animation.onfinish = () => {
      entry.node.style.setProperty("opacity", previousOpacity)
      if (previousOpacity === "") entry.node.style.removeProperty("opacity")
      finish()
    }
  }

  /** `RestoreFocus`: after a keyboard drag, focus returns to the dragged node. */
  const restoreFocus = (id: string, target: Element) => {
    if (document.activeElement === target) return
    const node = entries.get(id)?.node ?? find("kanban-item", id) ?? find("kanban-column", id)
    if (!node) return
    requestAnimationFrame(() => {
      const focusable = node.matches(FOCUSABLE) ? node : node.querySelector<HTMLElement>(FOCUSABLE)
      focusable?.focus()
    })
  }

  // ---------------------------------------------------------------------------
  // Collisions
  // ---------------------------------------------------------------------------

  const collide = (d: Drag): string | null => {
    const collisionRect = adjustedRect(d.base, d.translate)
    const pointer = d.initial ? { x: d.initial.x + d.translate.x, y: d.initial.y + d.translate.y } : null
    const all = [...entries.keys()]
    const args = { collisionRect, droppableRects: rects, containers: all, pointer }
    if (isColumn(d.id)) {
      const first = closestCenter({ ...args, containers: all.filter(isColumn) })[0]
      return first?.id ?? null
    }
    if (pointer === null) return rectIntersection(args)[0]?.id ?? null
    let overId: string | null = pointerWithin(args)[0]?.id ?? null
    if (overId !== null) {
      if (isColumn(overId)) {
        const ids = new Set(itemsOf(overId))
        overId = closestCenter({ ...args, containers: all.filter((id) => ids.has(id)) })[0]?.id ?? overId
      }
      lastOver = overId
      return overId
    }
    return lastOver ?? rectIntersection(args)[0]?.id ?? null
  }

  // ---------------------------------------------------------------------------
  // Kanban handlers
  // ---------------------------------------------------------------------------

  const setLayout = (next: Layout) => {
    layout = next
    pending = true
    hooks.valueChange(next)
  }

  const indexIn = (container: string, id: string) => itemsOf(container).indexOf(id)

  const handleDragOver = (active: string, over: string | null) => {
    if (options.hasMove) return
    if (over === null) return
    if (isColumn(active)) return
    const activeContainer = findContainer(active)
    const overContainer = findContainer(over)
    if (activeContainer === undefined || overContainer === undefined) return
    if (activeContainer !== overContainer) {
      const activeItems = itemsOf(activeContainer)
      const overItems = itemsOf(overContainer)
      const activeIndex = activeItems.indexOf(active)
      let overIndex = overItems.indexOf(over)
      if (isColumn(over)) overIndex = overItems.length
      const nextActive = [...activeItems]
      const nextOver = [...overItems]
      const [moved] = nextActive.splice(activeIndex, 1)
      nextOver.splice(overIndex, 0, moved as string)
      setLayout(
        layout.map(([id, items]) =>
          id === activeContainer ? ([id, nextActive] as const) : id === overContainer ? ([id, nextOver] as const) : ([id, items] as const)
        )
      )
    } else {
      const items = itemsOf(activeContainer)
      const activeIndex = items.indexOf(active)
      const overIndex = items.indexOf(over)
      if (activeIndex !== overIndex) {
        setLayout(layout.map(([id, list]) => (id === activeContainer ? ([id, arrayMove(list, activeIndex, overIndex)] as const) : ([id, list] as const))))
      }
    }
  }

  const commitChange = (final: Layout, active: string, over: string | null, kind: "item" | "column") => {
    if (!options.hasCommit) return
    const start = origin
    if (!start) return
    if (kind === "column") {
      const keys = final.map(([id]) => id)
      const overIndex = keys.indexOf(active)
      if (overIndex === -1 || overIndex === start.index) return
      hooks.commit(final, {
        kind: "column",
        activeContainer: active,
        activeIndex: start.index,
        overContainer: over ?? active,
        overIndex,
        previous: start.layout
      })
      return
    }
    let overContainer: string | undefined
    let overIndex = -1
    for (const [column, items] of final) {
      const found = items.indexOf(active)
      if (found !== -1) {
        overContainer = column
        overIndex = found
        break
      }
    }
    if (overContainer === undefined) return
    if (overContainer === start.container && overIndex === start.index) return
    hooks.commit(final, {
      kind: "item",
      activeContainer: start.container ?? overContainer,
      activeIndex: start.index,
      overContainer,
      overIndex,
      previous: start.layout
    })
  }

  const handleDragStart = (active: string) => {
    lastOver = null
    hooks.dragStart(active)
    if (options.hasCommit || options.restoreOnCancel) {
      const keys = columnIds()
      if (keys.includes(active)) origin = { layout, container: active, index: keys.indexOf(active) }
      else {
        const container = findContainer(active)
        origin = { layout, container, index: container === undefined ? -1 : indexIn(container, active) }
      }
    }
  }

  const handleDragCancel = (active: string) => {
    const start = origin
    if (options.restoreOnCancel && start && !options.hasMove) {
      setLayout(start.layout)
    } else if (options.hasCommit && start && !options.hasMove) {
      commitChange(layout, active, null, "item")
    }
    origin = null
    lastOver = null
    hooks.dragCancel(active)
  }

  const handleDragEnd = (active: string, over: string | null) => {
    lastOver = null
    hooks.dragEnd(active, over)
    if (over === null) {
      commitChange(layout, active, over, "item")
      origin = null
      return
    }
    if (options.hasMove && !isColumn(active)) {
      const activeContainer = findContainer(active)
      const overContainer = findContainer(over)
      if (activeContainer !== undefined && overContainer !== undefined) {
        const activeIndex = indexIn(activeContainer, active)
        const overIndex = isColumn(over) ? itemsOf(overContainer).length : indexIn(overContainer, over)
        hooks.move({ activeContainer, activeIndex, overContainer, overIndex })
      }
      origin = null
      return
    }
    if (isColumn(active) && isColumn(over)) {
      const keys = columnIds()
      const activeIndex = keys.indexOf(active)
      const overIndex = keys.indexOf(over)
      if (activeIndex !== overIndex) {
        const order = arrayMove(keys, activeIndex, overIndex)
        const next: Layout = order.map((key) => [key, itemsOf(key)] as const)
        setLayout(next)
        commitChange(next, active, over, "column")
      }
      origin = null
      return
    }
    if (isColumn(active)) {
      origin = null
      return
    }
    const activeContainer = findContainer(active)
    const overContainer = findContainer(over)
    if (activeContainer !== undefined && overContainer !== undefined && activeContainer === overContainer) {
      const items = itemsOf(activeContainer)
      const activeIndex = items.indexOf(active)
      const overIndex = items.indexOf(over)
      if (activeIndex !== overIndex) {
        const next: Layout = layout.map(([id, list]) =>
          id === activeContainer ? ([id, arrayMove(list, activeIndex, overIndex)] as const) : ([id, list] as const)
        )
        setLayout(next)
        commitChange(next, active, over, "item")
      } else {
        commitChange(layout, active, over, "item")
      }
    } else {
      commitChange(layout, active, over, "item")
    }
    origin = null
  }

  // ---------------------------------------------------------------------------
  // The drag
  // ---------------------------------------------------------------------------

  const setOver = (next: string | null) => {
    const d = drag
    if (d === null || d.over === next) return
    d.over = next
    hooks.announce(
      next !== null
        ? `Draggable item ${d.id} was moved over droppable area ${next}.`
        : `Draggable item ${d.id} is no longer over a droppable area.`
    )
    handleDragOver(d.id, next)
  }

  const refresh = () => {
    const d = drag
    if (d === null) return
    setOver(collide(d))
    if (!pending) sync()
    applyOverlay()
  }

  const start = (id: string, activator: "pointer" | "keyboard", initial: Point | null, target: Element) => {
    const entry = entries.get(id)
    if (!entry || drag !== null) return false
    const rect = clientRect(entry.node, true)
    drag = {
      id,
      variant: entry.kind,
      activator,
      startTarget: target,
      initial,
      base: rect,
      activeRect: rect,
      translate: { x: 0, y: 0 },
      over: null,
      reference: null
    }
    dropWaiting = null
    measureAll()
    const style = [
      "position:fixed",
      "touch-action:none",
      `width:${rect.width}px`,
      `height:${rect.height}px`,
      `top:${rect.top}px`,
      `left:${rect.left}px`,
      `transform:${cssTransform(IDENTITY)}`,
      "z-index:999",
      ...(activator === "keyboard" ? [`transition:${OVERLAY_KEYBOARD_TRANSITION}`] : [])
    ].join(";")
    hooks.started({ id, variant: entry.kind, style })
    handleDragStart(id)
    hooks.announce(`Picked up draggable item ${id}.`)
    refresh()
    return true
  }

  const move = (translate: Point) => {
    if (drag === null) return
    drag.translate = translate
    refresh()
  }

  const finish = (type: "end" | "cancel") => {
    const d = drag
    if (d === null) return
    hooks.announce(
      type === "end"
        ? d.over !== null
          ? `Draggable item ${d.id} was dropped over droppable area ${d.over}`
          : `Draggable item ${d.id} was dropped.`
        : `Dragging was cancelled. Draggable item ${d.id} was dropped.`
    )
    if (type === "end") handleDragEnd(d.id, d.over)
    else handleDragCancel(d.id)
    drag = null
    hooks.ended()
    const keyboard = d.activator === "keyboard"
    if (pending) {
      dropWaiting = { id: d.id, keyboard, target: d.startTarget }
      // The consumer may not accept the value; do not wait forever.
      let frames = 0
      const release = () => {
        if (destroyed || !pending || ++frames < 4) {
          if (!destroyed && pending) requestAnimationFrame(release)
          return
        }
        settle()
      }
      requestAnimationFrame(release)
    } else {
      sync()
      runDrop(d.id, keyboard, d.startTarget)
    }
  }

  /** The value did not change after all: show the sortables as they are. */
  const settle = () => {
    pending = false
    sync()
    const waiting = dropWaiting
    dropWaiting = null
    if (waiting) runDrop(waiting.id, waiting.keyboard, waiting.target)
  }

  // ---------------------------------------------------------------------------
  // Sensors
  // ---------------------------------------------------------------------------

  const resolve = (target: EventTarget | null): { readonly id: string; readonly node: HTMLElement } | null => {
    if (!(target instanceof Element) || inOverlay(target)) return null
    const handle = target.closest("[data-dnd-handle]")
    if (!handle || !root.contains(handle) || inOverlay(handle)) return null
    const kind = handle.getAttribute("data-dnd-handle")
    const owner = handle.closest(kind === "column" ? '[data-slot="kanban-column"]' : '[data-slot="kanban-item"]')
    if (!(owner instanceof HTMLElement) || inOverlay(owner)) return null
    const id = owner.getAttribute("data-value")
    if (id === null) return null
    if (owner.getAttribute("data-disabled") === "true") return null
    return { id, node: owner }
  }

  const removeSelection = () => document.getSelection()?.removeAllRanges()

  const pointerSensor = (
    kind: "mouse" | "touch",
    id: string,
    event: MouseEvent | TouchEvent,
    target: Element
  ): Sensor => {
    const point = (e: MouseEvent | TouchEvent): Point => {
      if (e instanceof MouseEvent) return { x: e.clientX, y: e.clientY }
      const t = e.touches[0] ?? e.changedTouches[0]
      return t ? { x: t.clientX, y: t.clientY } : { x: 0, y: 0 }
    }
    const initial = point(event)
    let activated = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const cleanups: Array<() => void> = []
    const listen = (
      on: EventTarget,
      name: string,
      handler: (e: any) => void,
      opts?: AddEventListenerOptions
    ) => {
      on.addEventListener(name, handler, opts)
      cleanups.push(() => on.removeEventListener(name, handler, opts))
    }
    const suppress = (e: Event) => e.stopPropagation()
    let documentCleanups: Array<() => void> = []
    const onDoc = (name: string, handler: (e: any) => void, opts?: AddEventListenerOptions) => {
      document.addEventListener(name, handler, opts)
      documentCleanups.push(() => document.removeEventListener(name, handler, opts))
    }

    const detach = () => {
      for (const c of cleanups.splice(0)) c()
      // Wait a task: the click that ends a drag must still be swallowed.
      const later = documentCleanups
      documentCleanups = []
      setTimeout(() => later.forEach((c) => c()), 50)
      if (timer !== null) clearTimeout(timer)
      timer = null
      if (sensor === self) sensor = null
    }
    const begin = () => {
      activated = true
      onDoc("click", suppress, { capture: true })
      removeSelection()
      onDoc("selectionchange", removeSelection)
      start(id, "pointer", initial, target)
    }
    const onMove = (e: MouseEvent | TouchEvent) => {
      const coordinates = point(e)
      const delta = { x: initial.x - coordinates.x, y: initial.y - coordinates.y }
      if (!activated) {
        const moved = Math.sqrt(delta.x ** 2 + delta.y ** 2)
        if (kind === "mouse") {
          if (moved > 10) begin()
        } else if (moved > 5) {
          self.cancel()
        }
        return
      }
      if (e.cancelable) e.preventDefault()
      move({ x: coordinates.x - initial.x, y: coordinates.y - initial.y })
    }
    const onEnd = () => {
      detach()
      if (activated) finish("end")
    }
    const self: Sensor = {
      cancel: () => {
        detach()
        if (activated) finish("cancel")
      }
    }
    if (kind === "mouse") {
      listen(document, "mousemove", onMove, { passive: false })
      listen(document, "mouseup", onEnd)
    } else {
      listen(target, "touchmove", onMove, { passive: false })
      listen(target, "touchend", onEnd)
      listen(target, "touchcancel", self.cancel)
      timer = setTimeout(begin, 250)
    }
    listen(window, "resize", self.cancel)
    listen(window, "dragstart", (e: Event) => e.preventDefault())
    listen(window, "visibilitychange", self.cancel)
    listen(window, "contextmenu", (e: Event) => e.preventDefault())
    onDoc("keydown", (e: KeyboardEvent) => {
      if (e.code === KEY_ESC) self.cancel()
    })
    return self
  }

  const keyboardSensor = (id: string, target: Element): Sensor => {
    const cleanups: Array<() => void> = []
    let timer: ReturnType<typeof setTimeout> | null = null
    const detach = () => {
      for (const c of cleanups.splice(0)) c()
      if (timer !== null) clearTimeout(timer)
      timer = null
      if (sensor === self) sensor = null
    }
    const self: Sensor = {
      cancel: () => {
        detach()
        finish("cancel")
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const code = event.code
      if (KEY_END.includes(code)) {
        event.preventDefault()
        detach()
        finish("end")
        return
      }
      if (code === KEY_ESC) {
        event.preventDefault()
        detach()
        finish("cancel")
        return
      }
      const d = drag
      if (d === null) return
      const collisionRect = adjustedRect(d.base, d.translate)
      const current = { x: collisionRect.left, y: collisionRect.top }
      if (d.reference === null) d.reference = current
      const next = sortableKeyboardCoordinates(event, d, collisionRect)
      if (next) {
        event.preventDefault()
        move({ x: next.x - d.reference.x, y: next.y - d.reference.y })
      }
    }
    start(id, "keyboard", null, target)
    timer = setTimeout(() => {
      document.addEventListener("keydown", onKeyDown)
      cleanups.push(() => document.removeEventListener("keydown", onKeyDown))
    })
    for (const name of ["resize", "visibilitychange"]) {
      window.addEventListener(name, self.cancel)
      cleanups.push(() => window.removeEventListener(name, self.cancel))
    }
    return self
  }

  /** `sortableKeyboardCoordinates`. */
  const sortableKeyboardCoordinates = (event: KeyboardEvent, d: Drag, collisionRect: Rect): Point | undefined => {
    const code = event.code
    if (code !== "ArrowDown" && code !== "ArrowRight" && code !== "ArrowUp" && code !== "ArrowLeft") return undefined
    event.preventDefault()
    const filtered: Array<string> = []
    for (const id of entries.keys()) {
      const rect = rects.get(id)
      if (!rect) continue
      if (code === "ArrowDown" && collisionRect.top < rect.top) filtered.push(id)
      else if (code === "ArrowUp" && collisionRect.top > rect.top) filtered.push(id)
      else if (code === "ArrowLeft" && collisionRect.left > rect.left) filtered.push(id)
      else if (code === "ArrowRight" && collisionRect.left < rect.left) filtered.push(id)
    }
    const collisions = closestCorners({ collisionRect, droppableRects: rects, containers: filtered, pointer: null })
    let closest: string | null = collisions[0]?.id ?? null
    if (closest === d.over && collisions.length > 1) closest = collisions[1]!.id
    if (closest === null) return undefined
    const activeEntry = entries.get(d.id)
    const target = entries.get(closest)
    const newRect = rects.get(closest)
    if (!activeEntry || !target || !newRect) return undefined
    const sameContainer = activeEntry.ctx === target.ctx
    const isAfterActive = sameContainer && activeEntry.index < target.index
    const offset = sameContainer
      ? { x: isAfterActive ? collisionRect.width - newRect.width : 0, y: isAfterActive ? collisionRect.height - newRect.height : 0 }
      : { x: 0, y: 0 }
    const rectCoordinates = { x: newRect.left, y: newRect.top }
    return offset.x && offset.y ? rectCoordinates : { x: rectCoordinates.x - offset.x, y: rectCoordinates.y - offset.y }
  }

  // ---------------------------------------------------------------------------
  // Listeners on the root
  // ---------------------------------------------------------------------------

  const onMouseDown = (event: MouseEvent) => {
    if (sensor !== null || drag !== null || event.defaultPrevented || event.button === 2) return
    if ((event as any).dndKit) return
    const hit = resolve(event.target)
    if (!hit) return
    ;(event as any).dndKit = { capturedBy: "mouse" }
    entries = scan()
    sensor = pointerSensor("mouse", hit.id, event, event.target as Element)
  }

  const onTouchStart = (event: TouchEvent) => {
    if (sensor !== null || drag !== null || event.defaultPrevented) return
    if ((event as any).dndKit) return
    const hit = resolve(event.target)
    if (!hit) return
    ;(event as any).dndKit = { capturedBy: "touch" }
    entries = scan()
    sensor = pointerSensor("touch", hit.id, event, event.target as Element)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (sensor !== null || drag !== null || event.defaultPrevented) return
    if ((event as any).dndKit) return
    if (!KEY_START.includes(event.code)) return
    const hit = resolve(event.target)
    if (!hit) return
    event.preventDefault()
    ;(event as any).dndKit = { capturedBy: "keyboard" }
    entries = scan()
    sensor = keyboardSensor(hit.id, event.target as Element)
  }

  root.addEventListener("mousedown", onMouseDown)
  root.addEventListener("touchstart", onTouchStart, { passive: true })
  root.addEventListener("keydown", onKeyDown)

  // Teardown for a pointer-driven drag whose element disappears.
  entries = scan()
  measureAll()

  // ---------------------------------------------------------------------------
  // New value from the owner
  // ---------------------------------------------------------------------------

  const key = (l: Layout) => JSON.stringify(l)

  return {
    update: (next, nextOptions) => {
      options = nextOptions
      if (key(next) === key(layout) && !pending) {
        // Same value: the nodes may still have been replaced.
        entries = scan()
        return
      }
      const before = entries
      layout = next
      pending = false
      const after = scan()
      // Which sortable contexts changed their items.
      const changed = new Set<string>()
      const previousCtx = new Map<string, ReadonlyArray<string>>()
      for (const entry of before.values()) {
        const list = previousCtx.get(entry.ctx) ?? []
        ;(list as Array<string>)[entry.index] = entry.id
        previousCtx.set(entry.ctx, list)
      }
      for (const ctx of ctxOrder()) {
        const now = ctxItems(ctx)
        const was = previousCtx.get(ctx) ?? []
        if (now.length !== was.length || now.some((id, i) => id !== was[i])) changed.add(ctx)
      }
      // useDerivedTransform: a sortable whose index changed starts from where
      // it was and animates to where it is.
      const derived = new Map<string, Transform>()
      const sorting = drag !== null
      for (const entry of after.values()) {
        const old = before.get(entry.id)
        if (!old || old.node !== entry.node || old.ctx !== entry.ctx || old.index === entry.index) continue
        const itemsChanged = changed.has(entry.ctx)
        const previousNew = old.projected
        const animate = itemsChanged && entry.index === previousNew ? false : sorting ? true : previousNew !== entry.index
        if (!animate) continue
        const initial = rects.get(entry.id)
        if (!initial) continue
        const current = clientRect(entry.node, true)
        const delta = {
          x: initial.left - current.left,
          y: initial.top - current.top,
          scaleX: initial.width / current.width,
          scaleY: initial.height / current.height
        }
        if (delta.x || delta.y) derived.set(entry.id, delta)
      }
      entries = after
      // The derived start frame, then the transition to the final position.
      sync(changed, derived)
      if (derived.size > 0) void root.offsetHeight
      sync()
      measureAll()
      if (drag !== null) {
        setOver(collide(drag))
        if (!pending) sync()
        applyOverlay()
      }
      const waiting = dropWaiting
      if (waiting && !pending) {
        dropWaiting = null
        runDrop(waiting.id, waiting.keyboard, waiting.target)
      }
    },
    destroy: () => {
      destroyed = true
      root.removeEventListener("mousedown", onMouseDown)
      root.removeEventListener("touchstart", onTouchStart)
      root.removeEventListener("keydown", onKeyDown)
      watcher.disconnect()
      sensor?.cancel()
    }
  }
}
