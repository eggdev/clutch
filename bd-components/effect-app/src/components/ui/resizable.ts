import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { GripVertical, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Resizable panels: react-resizable-panels (3.0.6) without React.
//
// The markup is the library's: a group `<div data-panel-group>` of
// `<div data-panel>` panels (sized with `flex-grow`) split by
// `<div role="separator" data-resize-handle>` handles. One Mount on the
// group owns the layout (percentages that add up to 100), the pointer drag
// with the library's hit-area margin and cursor, the splitter keyboard
// (arrows, Home/End, F6, Enter for a collapsible panel), the handles'
// `data-resize-handle-state` and the ARIA values. The layout lives in the DOM,
// as the library's does between renders: a panel's `flex-grow` and
// `data-panel-size`, a handle's `aria-valuenow`.
//
// Also the library's: `autoSaveId` persistence (`localStorage`, the same key
// and value format, written 100 ms after the last change), `onLayout` and the
// panels' `onResize` / `onCollapse` / `onExpand` and handles' callbacks (as
// messages, through the options' functions), `order` and `tagName`, and the
// imperative handles (`ref`: `collapse()`, `expand()`, `resize()`, `getSize()`
// on a panel, `getLayout()` and `setLayout()` on the group).
//
// Not ported: the development warnings.

// -----------------------------------------------------------------------------
// Layout math (react-resizable-panels `utils`)
// -----------------------------------------------------------------------------

const PRECISION = 10

interface PanelConstraints {
  readonly collapsedSize?: number
  readonly collapsible?: boolean
  readonly defaultSize?: number
  readonly maxSize?: number
  readonly minSize?: number
}

const fuzzyCompareNumbers = (actual: number, expected: number, fractionDigits = PRECISION) =>
  actual.toFixed(fractionDigits) === expected.toFixed(fractionDigits) ? 0 : actual > expected ? 1 : -1

const fuzzyNumbersEqual = (actual: number, expected: number, fractionDigits = PRECISION) =>
  fuzzyCompareNumbers(actual, expected, fractionDigits) === 0

const fuzzyLayoutsEqual = (actual: ReadonlyArray<number>, expected: ReadonlyArray<number>) =>
  actual.length === expected.length && actual.every((size, index) => fuzzyNumbersEqual(size, expected[index]!))

const compareLayouts = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) =>
  a.length === b.length && a.every((size, index) => size == b[index])

/** A panel's size, held to its constraints. Percentages. */
const resizePanel = (constraints: ReadonlyArray<PanelConstraints>, panelIndex: number, size: number) => {
  const { collapsedSize = 0, collapsible, maxSize = 100, minSize = 0 } = constraints[panelIndex]!
  if (fuzzyCompareNumbers(size, minSize) < 0) {
    if (collapsible) {
      // Collapsible panels snap closed or open only once they cross the halfway point between collapsed and min size.
      const halfwayPoint = (collapsedSize + minSize) / 2
      size = fuzzyCompareNumbers(size, halfwayPoint) < 0 ? collapsedSize : minSize
    } else {
      size = minSize
    }
  }
  size = Math.min(maxSize, size)
  return parseFloat(size.toFixed(PRECISION))
}

type Trigger = "keyboard" | "mouse-or-touch" | "imperative-api"

const adjustLayoutByDelta = (options: {
  readonly delta: number
  readonly initialLayout: ReadonlyArray<number>
  readonly panelConstraints: ReadonlyArray<PanelConstraints>
  readonly pivotIndices: readonly [number, number]
  readonly prevLayout: ReadonlyArray<number>
  readonly trigger: Trigger
}): ReadonlyArray<number> => {
  const { initialLayout, panelConstraints, pivotIndices, prevLayout, trigger } = options
  let delta = options.delta
  if (fuzzyNumbersEqual(delta, 0)) return initialLayout
  const nextLayout = [...initialLayout]
  const [firstPivotIndex, secondPivotIndex] = pivotIndices
  let deltaApplied = 0

  // A keyboard resize expands or collapses a collapsible panel in one step,
  // with no halfway threshold.
  if (trigger === "keyboard") {
    {
      const index = delta < 0 ? secondPivotIndex : firstPivotIndex
      const { collapsedSize = 0, collapsible, minSize = 0 } = panelConstraints[index]!
      if (collapsible) {
        const prevSize = initialLayout[index]!
        if (fuzzyNumbersEqual(prevSize, collapsedSize)) {
          const localDelta = minSize - prevSize
          if (fuzzyCompareNumbers(localDelta, Math.abs(delta)) > 0) delta = delta < 0 ? 0 - localDelta : localDelta
        }
      }
    }
    {
      const index = delta < 0 ? firstPivotIndex : secondPivotIndex
      const { collapsedSize = 0, collapsible, minSize = 0 } = panelConstraints[index]!
      if (collapsible) {
        const prevSize = initialLayout[index]!
        if (fuzzyNumbersEqual(prevSize, minSize)) {
          const localDelta = prevSize - collapsedSize
          if (fuzzyCompareNumbers(localDelta, Math.abs(delta)) > 0) delta = delta < 0 ? 0 - localDelta : localDelta
        }
      }
    }
  }

  {
    // The most the panels on the far side of the pivot can give or take.
    const increment = delta < 0 ? 1 : -1
    let index = delta < 0 ? secondPivotIndex : firstPivotIndex
    let maxAvailableDelta = 0
    while (true) {
      const prevSize = initialLayout[index]!
      const maxSafeSize = resizePanel(panelConstraints, index, 100)
      maxAvailableDelta += maxSafeSize - prevSize
      index += increment
      if (index < 0 || index >= panelConstraints.length) break
    }
    const minAbsDelta = Math.min(Math.abs(delta), Math.abs(maxAvailableDelta))
    delta = delta < 0 ? 0 - minAbsDelta : minAbsDelta
  }

  {
    // What one panel gains, the others lose, within their constraints.
    const pivotIndex = delta < 0 ? firstPivotIndex : secondPivotIndex
    let index = pivotIndex
    while (index >= 0 && index < panelConstraints.length) {
      const deltaRemaining = Math.abs(delta) - Math.abs(deltaApplied)
      const prevSize = initialLayout[index]!
      const unsafeSize = prevSize - deltaRemaining
      const safeSize = resizePanel(panelConstraints, index, unsafeSize)
      if (!fuzzyNumbersEqual(prevSize, safeSize)) {
        deltaApplied += prevSize - safeSize
        nextLayout[index] = safeSize
        if (deltaApplied.toFixed(3).localeCompare(Math.abs(delta).toFixed(3), undefined, { numeric: true }) >= 0) break
      }
      if (delta < 0) index--
      else index++
    }
  }

  // No panel could resize: a drag past a boundary is ignored.
  if (fuzzyLayoutsEqual(prevLayout, nextLayout)) return prevLayout

  {
    // Give the applied delta to the panel on the other side.
    const pivotIndex = delta < 0 ? secondPivotIndex : firstPivotIndex
    const prevSize = initialLayout[pivotIndex]!
    const unsafeSize = prevSize + deltaApplied
    const safeSize = resizePanel(panelConstraints, pivotIndex, unsafeSize)
    nextLayout[pivotIndex] = safeSize
    // One panel changing its collapsed state can leave a remainder.
    if (!fuzzyNumbersEqual(safeSize, unsafeSize)) {
      let deltaRemaining = unsafeSize - safeSize
      let index = delta < 0 ? secondPivotIndex : firstPivotIndex
      while (index >= 0 && index < panelConstraints.length) {
        const prevSize = nextLayout[index]!
        const unsafeSize = prevSize + deltaRemaining
        const safeSize = resizePanel(panelConstraints, index, unsafeSize)
        if (!fuzzyNumbersEqual(prevSize, safeSize)) {
          deltaRemaining -= safeSize - prevSize
          nextLayout[index] = safeSize
        }
        if (fuzzyNumbersEqual(deltaRemaining, 0)) break
        if (delta > 0) index--
        else index++
      }
    }
  }

  // A layout that does not add up to 100% cannot take this delta.
  const totalSize = nextLayout.reduce((total, size) => size + total, 0)
  if (!fuzzyNumbersEqual(totalSize, 100)) return prevLayout
  return nextLayout
}

const calculateAriaValues = (
  layout: ReadonlyArray<number>,
  panels: ReadonlyArray<PanelConstraints>,
  pivotIndices: readonly [number, number]
) => {
  let currentMinSize = 0
  let currentMaxSize = 100
  let totalMinSize = 0
  let totalMaxSize = 0
  panels.forEach(({ maxSize = 100, minSize = 0 }, index) => {
    if (index === pivotIndices[0]) {
      currentMinSize = minSize
      currentMaxSize = maxSize
    } else {
      totalMinSize += minSize
      totalMaxSize += maxSize
    }
  })
  return {
    valueMax: Math.min(currentMaxSize, 100 - totalMinSize),
    valueMin: Math.max(currentMinSize, 100 - totalMaxSize),
    valueNow: layout[pivotIndices[0]]
  }
}

const calculateUnsafeDefaultLayout = (panels: ReadonlyArray<PanelConstraints>) => {
  const layout: Array<number> = Array(panels.length)
  let numPanelsWithSizes = 0
  let remainingSize = 100
  panels.forEach(({ defaultSize }, index) => {
    if (defaultSize != null) {
      numPanelsWithSizes++
      layout[index] = defaultSize
      remainingSize -= defaultSize
    }
  })
  // What is left goes evenly to the panels without a default size.
  panels.forEach(({ defaultSize }, index) => {
    if (defaultSize != null) return
    const size = remainingSize / (panels.length - numPanelsWithSizes)
    numPanelsWithSizes++
    layout[index] = size
    remainingSize -= size
  })
  return layout
}

const validatePanelGroupLayout = (
  prevLayout: ReadonlyArray<number>,
  panelConstraints: ReadonlyArray<PanelConstraints>
) => {
  const nextLayout = [...prevLayout]
  const nextLayoutTotalSize = nextLayout.reduce((accumulated, current) => accumulated + current, 0)
  if (!fuzzyNumbersEqual(nextLayoutTotalSize, 100) && nextLayout.length > 0) {
    for (let index = 0; index < panelConstraints.length; index++) {
      nextLayout[index] = (100 / nextLayoutTotalSize) * nextLayout[index]!
    }
  }
  let remainingSize = 0
  for (let index = 0; index < panelConstraints.length; index++) {
    const unsafeSize = nextLayout[index]!
    const safeSize = resizePanel(panelConstraints, index, unsafeSize)
    if (unsafeSize != safeSize) {
      remainingSize += unsafeSize - safeSize
      nextLayout[index] = safeSize
    }
  }
  // Left over space goes to any panel that takes it.
  if (!fuzzyNumbersEqual(remainingSize, 0)) {
    for (let index = 0; index < panelConstraints.length; index++) {
      const prevSize = nextLayout[index]!
      const safeSize = resizePanel(panelConstraints, index, prevSize + remainingSize)
      if (prevSize !== safeSize) {
        remainingSize -= safeSize - prevSize
        nextLayout[index] = safeSize
        if (fuzzyNumbersEqual(remainingSize, 0)) break
      }
    }
  }
  return nextLayout
}

// -----------------------------------------------------------------------------
// Global cursor and pointer handling (react-resizable-panels `PanelResizeHandle`
// registry): the handles of every group on the page share one set of
// document listeners, so a pointer near a handle (the hit area margin) counts.
// -----------------------------------------------------------------------------

const EXCEEDED_HORIZONTAL_MIN = 0b0001
const EXCEEDED_HORIZONTAL_MAX = 0b0010
const EXCEEDED_VERTICAL_MIN = 0b0100
const EXCEEDED_VERTICAL_MAX = 0b1000

type CursorState = "horizontal" | "intersection" | "vertical"

let currentCursorStyle: string | null = null
let cursorStyleElement: HTMLStyleElement | null = null
let prevRuleIndex = -1

const getCursorStyle = (state: CursorState, constraintFlags: number) => {
  const horizontalMin = (constraintFlags & EXCEEDED_HORIZONTAL_MIN) !== 0
  const horizontalMax = (constraintFlags & EXCEEDED_HORIZONTAL_MAX) !== 0
  const verticalMin = (constraintFlags & EXCEEDED_VERTICAL_MIN) !== 0
  const verticalMax = (constraintFlags & EXCEEDED_VERTICAL_MAX) !== 0
  if (constraintFlags) {
    if (horizontalMin) return verticalMin ? "se-resize" : verticalMax ? "ne-resize" : "e-resize"
    if (horizontalMax) return verticalMin ? "sw-resize" : verticalMax ? "nw-resize" : "w-resize"
    if (verticalMin) return "s-resize"
    if (verticalMax) return "n-resize"
  }
  return state === "horizontal" ? "ew-resize" : state === "intersection" ? "move" : "ns-resize"
}

const resetGlobalCursorStyle = () => {
  if (cursorStyleElement !== null) {
    document.head.removeChild(cursorStyleElement)
    currentCursorStyle = null
    cursorStyleElement = null
    prevRuleIndex = -1
  }
}

const setGlobalCursorStyle = (state: CursorState, constraintFlags: number) => {
  const style = getCursorStyle(state, constraintFlags)
  if (currentCursorStyle === style) return
  currentCursorStyle = style
  if (cursorStyleElement === null) {
    cursorStyleElement = document.createElement("style")
    document.head.appendChild(cursorStyleElement)
  }
  if (prevRuleIndex >= 0) cursorStyleElement.sheet?.removeRule(prevRuleIndex)
  prevRuleIndex = cursorStyleElement.sheet?.insertRule(`*{cursor: ${style} !important;}`) ?? -1
}

type HandleAction = "down" | "move" | "up"

interface HandleData {
  readonly direction: "horizontal" | "vertical"
  readonly element: HTMLElement
  readonly hitAreaMargins: { readonly coarse: number; readonly fine: number }
  readonly setResizeHandlerState: (action: HandleAction, isActive: boolean, event: PointerEvent | null) => void
}

const isCoarsePointer = typeof matchMedia === "function" && matchMedia("(pointer:coarse)").matches
let intersectingHandles: Array<HandleData> = []
let isPointerDown = false
const ownerDocumentCounts = new Map<Document, number>()
const panelConstraintFlags = new Map<string, number>()
const registeredResizeHandlers = new Set<HandleData>()
let listenersAbortController: AbortController | undefined

const eventCoordinates = (event: PointerEvent) =>
  event.isPrimary ? { x: event.clientX, y: event.clientY } : { x: Infinity, y: Infinity }

const isWithinResizeHandle = (element: unknown) => {
  let current = element instanceof Element ? element : null
  while (current) {
    if (current.hasAttribute("data-resize-handle")) return true
    current = current.parentElement
  }
  return false
}

const recalculateIntersectingHandles = (x: number, y: number) => {
  intersectingHandles.splice(0)
  registeredResizeHandlers.forEach((data) => {
    const { bottom, left, right, top } = data.element.getBoundingClientRect()
    const margin = isCoarsePointer ? data.hitAreaMargins.coarse : data.hitAreaMargins.fine
    if (x >= left - margin && x <= right + margin && y >= top - margin && y <= bottom + margin) {
      intersectingHandles.push(data)
    }
  })
}

const updateCursor = () => {
  let intersectsHorizontal = false
  let intersectsVertical = false
  intersectingHandles.forEach(({ direction }) => {
    if (direction === "horizontal") intersectsHorizontal = true
    else intersectsVertical = true
  })
  let constraintFlags = 0
  panelConstraintFlags.forEach((flag) => {
    constraintFlags |= flag
  })
  if (intersectsHorizontal && intersectsVertical) setGlobalCursorStyle("intersection", constraintFlags)
  else if (intersectsHorizontal) setGlobalCursorStyle("horizontal", constraintFlags)
  else if (intersectsVertical) setGlobalCursorStyle("vertical", constraintFlags)
  else resetGlobalCursorStyle()
}

const updateResizeHandlerStates = (action: HandleAction, event: PointerEvent) => {
  registeredResizeHandlers.forEach((data) => {
    data.setResizeHandlerState(action, intersectingHandles.includes(data), event)
  })
}

const handlePointerDown = (event: PointerEvent) => {
  const { x, y } = eventCoordinates(event)
  isPointerDown = true
  recalculateIntersectingHandles(x, y)
  updateListeners()
  if (intersectingHandles.length > 0) {
    updateResizeHandlerStates("down", event)
    updateCursor()
    event.preventDefault()
    if (!isWithinResizeHandle(event.target)) event.stopImmediatePropagation()
  }
}

const handlePointerMove = (event: PointerEvent) => {
  const { x, y } = eventCoordinates(event)
  // The pointer was released outside the window.
  if (isPointerDown && event.type !== "pointerleave" && event.buttons === 0) {
    isPointerDown = false
    updateResizeHandlerStates("up", event)
  }
  // Once pressed, the same handles stay locked until release.
  if (!isPointerDown) recalculateIntersectingHandles(x, y)
  updateResizeHandlerStates("move", event)
  updateCursor()
  if (intersectingHandles.length > 0) event.preventDefault()
}

const handlePointerUp = (event: PointerEvent) => {
  const { x, y } = eventCoordinates(event)
  panelConstraintFlags.clear()
  isPointerDown = false
  if (intersectingHandles.length > 0) {
    event.preventDefault()
    if (!isWithinResizeHandle(event.target)) event.stopImmediatePropagation()
  }
  updateResizeHandlerStates("up", event)
  recalculateIntersectingHandles(x, y)
  updateCursor()
  updateListeners()
}

function updateListeners() {
  listenersAbortController?.abort()
  listenersAbortController = new AbortController()
  const options = { capture: true, signal: listenersAbortController.signal }
  if (!registeredResizeHandlers.size) return
  const listen = (body: HTMLElement, type: string, listener: (event: PointerEvent) => void) =>
    body.addEventListener(type, listener as EventListener, options)
  if (isPointerDown) {
    if (intersectingHandles.length > 0) {
      ownerDocumentCounts.forEach((count, ownerDocument) => {
        if (count > 0) {
          listen(ownerDocument.body, "contextmenu", handlePointerUp)
          listen(ownerDocument.body, "pointerleave", handlePointerMove)
          listen(ownerDocument.body, "pointermove", handlePointerMove)
        }
      })
    }
    ownerDocumentCounts.forEach((_, ownerDocument) => {
      listen(ownerDocument.body, "pointerup", handlePointerUp)
      listen(ownerDocument.body, "pointercancel", handlePointerUp)
    })
  } else {
    ownerDocumentCounts.forEach((count, ownerDocument) => {
      if (count > 0) {
        listen(ownerDocument.body, "pointerdown", handlePointerDown)
        listen(ownerDocument.body, "pointermove", handlePointerMove)
      }
    })
  }
}

const registerResizeHandle = (resizeHandleId: string, data: HandleData) => {
  const { ownerDocument } = data.element
  ownerDocumentCounts.set(ownerDocument, (ownerDocumentCounts.get(ownerDocument) ?? 0) + 1)
  registeredResizeHandlers.add(data)
  updateListeners()
  return () => {
    panelConstraintFlags.delete(resizeHandleId)
    registeredResizeHandlers.delete(data)
    const count = ownerDocumentCounts.get(ownerDocument) ?? 1
    ownerDocumentCounts.set(ownerDocument, count - 1)
    updateListeners()
    if (count === 1) ownerDocumentCounts.delete(ownerDocument)
    // A handle that leaves while the pointer is on it stops its drag.
    if (intersectingHandles.includes(data)) {
      intersectingHandles.splice(intersectingHandles.indexOf(data), 1)
      updateCursor()
      data.setResizeHandlerState("up", true, null)
    }
  }
}

// -----------------------------------------------------------------------------
// Storage (react-resizable-panels `PanelGroup`'s `storage` and `autoSaveId`)
// -----------------------------------------------------------------------------

/** What `autoSaveId` reads and writes: `localStorage` by default. */
export interface ResizableStorage {
  readonly getItem: (name: string) => string | null
  readonly setItem: (name: string, value: string) => void
}

let defaultStorageImpl: ResizableStorage | null = null
const defaultStorage: ResizableStorage = {
  getItem: (name) => {
    initializeDefaultStorage()
    return defaultStorageImpl!.getItem(name)
  },
  setItem: (name, value) => {
    initializeDefaultStorage()
    defaultStorageImpl!.setItem(name, value)
  }
}

// The group can render where `localStorage` is missing or refuses: it logs the error and goes on without.
const initializeDefaultStorage = () => {
  if (defaultStorageImpl !== null) return
  try {
    if (typeof localStorage === "undefined") throw new Error("localStorage not supported in this environment")
    defaultStorageImpl = {
      getItem: (name) => localStorage.getItem(name),
      setItem: (name, value) => localStorage.setItem(name, value)
    }
  } catch (error) {
    console.error(error)
    defaultStorageImpl = { getItem: () => null, setItem: () => {} }
  }
}

interface SavedState {
  expandToSizes: Record<string, number>
  layout: Array<number>
}

const getPanelGroupKey = (autoSaveId: string) => `react-resizable-panels:${autoSaveId}`

// Panel ids may be the caller's (stable) or generated, so a generated id is not part of the key:
// its constraints are, as the library has it. Sorted, so a layout is remembered when panels are reordered.
const getPanelKey = (panels: ReadonlyArray<PanelSpec>) =>
  panels
    .map((panel) =>
      panel.idIsFromProps
        ? panel.id
        : panel.order
        ? `${panel.order}:${JSON.stringify(constraintsOf(panel))}`
        : JSON.stringify(constraintsOf(panel))
    )
    .sort((a, b) => a.localeCompare(b))
    .join(",")

const loadSerializedPanelGroupState = (autoSaveId: string, storage: ResizableStorage): Record<string, SavedState> | null => {
  try {
    const serialized = storage.getItem(getPanelGroupKey(autoSaveId))
    if (serialized) {
      const parsed = JSON.parse(serialized)
      if (typeof parsed === "object" && parsed != null) return parsed
    }
  } catch {
    // An unreadable value is no saved state.
  }
  return null
}

const loadPanelGroupState = (autoSaveId: string, panels: ReadonlyArray<PanelSpec>, storage: ResizableStorage) => {
  const state = loadSerializedPanelGroupState(autoSaveId, storage) ?? {}
  return state[getPanelKey(panels)] ?? null
}

const savePanelGroupState = (
  autoSaveId: string,
  panels: ReadonlyArray<PanelSpec>,
  panelSizesBeforeCollapse: ReadonlyMap<string, number>,
  sizes: ReadonlyArray<number>,
  storage: ResizableStorage
) => {
  const state = loadSerializedPanelGroupState(autoSaveId, storage) ?? {}
  state[getPanelKey(panels)] = {
    expandToSizes: Object.fromEntries(panelSizesBeforeCollapse.entries()),
    layout: [...sizes]
  }
  try {
    storage.setItem(getPanelGroupKey(autoSaveId), JSON.stringify(state))
  } catch (error) {
    console.error(error)
  }
}

// The library limits how often it writes: one pending save per `autoSaveId`, the last wins.
const LOCAL_STORAGE_DEBOUNCE_INTERVAL = 100
const debounceMap: Record<string, (...args: Parameters<typeof savePanelGroupState>) => void> = {}
const debounce = <A extends Array<any>>(callback: (...args: A) => void, durationMs: number) => {
  let timeoutId: ReturnType<typeof setTimeout> | null = null
  return (...args: A) => {
    if (timeoutId !== null) clearTimeout(timeoutId)
    timeoutId = setTimeout(() => callback(...args), durationMs)
  }
}

const areEqual = (a: ReadonlyArray<number>, b: ReadonlyArray<number>) =>
  a.length === b.length && a.every((size, index) => size === b[index])

// -----------------------------------------------------------------------------
// The group's Mount
// -----------------------------------------------------------------------------

interface PanelSpec extends PanelConstraints {
  readonly id: string
  /** The caller gave the id: it is part of the saved layout's key. */
  readonly idIsFromProps: boolean
  readonly order: number | null
  /** The caller listens: the mount only reports what is heard. */
  readonly onResize: boolean
  readonly onCollapse: boolean
  readonly onExpand: boolean
}

interface HandleSpec {
  readonly id: string
  readonly disabled?: boolean
  readonly coarse?: number
  readonly fine?: number
  readonly onDragging: boolean
  readonly onClick: boolean
  readonly onPointerDown: boolean
  readonly onPointerUp: boolean
  readonly onFocus: boolean
  readonly onBlur: boolean
}

interface GroupSpec {
  readonly groupId: string
  readonly direction: "horizontal" | "vertical"
  readonly keyboardResizeBy: number | null
  readonly autoSaveId: string | null
  readonly onLayout: boolean
  readonly panels: ReadonlyArray<PanelSpec>
  readonly handles: ReadonlyArray<HandleSpec>
}

interface DragState {
  readonly dragHandleId: string
  readonly initialCursorPosition: number
  readonly initialLayout: ReadonlyArray<number>
}

/** A panel's constraints as the library holds them: this key order is the saved layout's key. */
const constraintsOf = (panel: PanelConstraints): PanelConstraints => ({
  collapsedSize: panel.collapsedSize,
  collapsible: panel.collapsible,
  defaultSize: panel.defaultSize,
  maxSize: panel.maxSize,
  minSize: panel.minSize
} as PanelConstraints)

/** `registerPanel` keeps the panels by `order`: those without one first, stable. */
const sortPanels = (panels: ReadonlyArray<PanelSpec>) =>
  [...panels].sort((a, b) => {
    if (a.order == null && b.order == null) return 0
    if (a.order == null) return -1
    if (b.order == null) return 1
    return a.order - b.order
  })

/** The imperative handle of a `Panel` (`ref`): the library's `ImperativePanelHandle`. */
export interface ResizablePanelHandle {
  readonly collapse: () => void
  readonly expand: (minSize?: number) => void
  readonly getId: () => string
  readonly getSize: () => number
  readonly isCollapsed: () => boolean
  readonly isExpanded: () => boolean
  readonly resize: (size: number) => void
}

/** The imperative handle of a `PanelGroup` (`ref`): the library's `ImperativePanelGroupHandle`. */
export interface ResizableGroupHandle {
  readonly getId: () => string
  readonly getLayout: () => ReadonlyArray<number>
  readonly setLayout: (layout: ReadonlyArray<number>) => void
}

/** What the caller's functions are, by group: the mount reads them when it needs them. */
interface Runtime {
  storage: ResizableStorage | undefined
  groupRef: ((handle: ResizableGroupHandle | null) => void) | undefined
  panelRefs: Map<string, (handle: ResizablePanelHandle | null) => void>
}
const runtimes = new Map<string, Runtime>()

const ResizableMessage = UiSchema.TaggedEnum({
  /**
   * What the library calls back: `kind` is `layout` (`onLayout`, `values` the layout), `resize`
   * (`values` the size and, when there was one, the previous size), `collapse`, `expand`,
   * `dragging` (`flag`), `click`, `pointerdown`, `pointerup`, `focus` or `blur`. `id` is the
   * panel's or handle's.
   */
  Notified: { kind: Schema.String, id: Schema.String, values: Schema.Array(Schema.Number), flag: Schema.Boolean }
})

const ResizableEvents = UiSchema.TaggedEnum({
  Notified: { kind: Schema.String, id: Schema.String, values: Schema.Array(Schema.Number), flag: Schema.Boolean }
})

const ResizableGroup = Mount.makeStream(
  "ResizableGroup",
  { args: { groupId: Schema.String, spec: Schema.String } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof ResizableMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const notify = (kind: string, id = "", values: ReadonlyArray<number> = [], flag = false) =>
          Queue.offerUnsafe(queue, ResizableMessage.Notified({ kind, id, values, flag }))
        const runtime = () => runtimes.get(args.groupId)
        const storage = () => runtime()?.storage ?? defaultStorage
        let spec = JSON.parse(args.spec) as GroupSpec
        // `eagerValuesRef`: what the API and the next resize read, set as soon as a layout is decided.
        let eager: ReadonlyArray<number> = []
        // The `layout` state: what is painted, what `aria-valuenow` and the saved layout hold.
        let painted: ReadonlyArray<number> = []
        let panelDataArray: ReadonlyArray<PanelSpec> = sortPanels(spec.panels)
        let dragState: DragState | null = null
        let prevDelta = 0
        let cleanups: Array<() => void> = []
        const lastNotified: Record<string, number> = {}
        let panelSizeBeforeCollapse = new Map<string, number>()

        const panelElement = (id: string) => node.querySelector<HTMLElement>(`[data-panel-id="${id}"]`)
        const handleElement = (id: string) => node.querySelector<HTMLElement>(`[data-panel-resize-handle-id="${id}"]`)
        const constraints = () => panelDataArray.map((panel) => constraintsOf(panel))
        const pivotIndices = (handleId: string): readonly [number, number] => {
          const index = spec.handles.findIndex((handle) => handle.id === handleId)
          return index >= 0 ? [index, index + 1] : [-1, -1]
        }

        /** The layout as the panels' `flex-grow` and the handles' ARIA values. */
        const paint = () => {
          panelDataArray.forEach((panel, index) => {
            const element = panelElement(panel.id)
            if (element === null) return
            const size = painted[index]
            // A group of one panel fills the whole space; before a layout, the default size.
            const flexGrow = size == null
              ? panel.defaultSize != null ? panel.defaultSize.toFixed(3) : "1"
              : panelDataArray.length === 1
              ? "1"
              : size.toFixed(3)
            element.style.flexGrow = flexGrow
            element.style.pointerEvents = dragState !== null ? "none" : ""
            element.setAttribute("data-panel-size", parseFloat(flexGrow).toFixed(1))
          })
          const handles = spec.handles
          for (let index = 0; index < panelDataArray.length - 1; index++) {
            const element = handles[index] === undefined ? null : handleElement(handles[index]!.id)
            const panel = panelDataArray[index]
            if (element === null || panel === undefined) continue
            const { valueMax, valueMin, valueNow } = calculateAriaValues(painted, constraints(), [index, index + 1])
            element.setAttribute("aria-controls", panel.id)
            element.setAttribute("aria-valuemax", "" + Math.round(valueMax))
            element.setAttribute("aria-valuemin", "" + Math.round(valueMin))
            element.setAttribute("aria-valuenow", valueNow != null ? "" + Math.round(valueNow) : "")
          }
        }

        /** `autoSaveId`: the effect that follows every new layout, saved by `savePanelGroupState`, debounced. */
        const scheduleSave = () => {
          const autoSaveId = spec.autoSaveId
          if (!autoSaveId) return
          if (painted.length === 0 || painted.length !== panelDataArray.length) return
          let debouncedSave = debounceMap[autoSaveId]
          if (debouncedSave == null) {
            debouncedSave = debounce(savePanelGroupState, LOCAL_STORAGE_DEBOUNCE_INTERVAL)
            debounceMap[autoSaveId] = debouncedSave
          }
          debouncedSave(autoSaveId, [...panelDataArray], new Map(panelSizeBeforeCollapse), painted, storage())
        }

        /** `callPanelCallbacks`: the size, collapse and expand callbacks, for what changed since the last. */
        const callPanelCallbacks = (layout: ReadonlyArray<number>) => {
          layout.forEach((size, index) => {
            const panel = panelDataArray[index]
            if (panel === undefined) return
            const { collapsedSize = 0, collapsible } = panel
            const last = lastNotified[panel.id]
            if (last == null || size !== last) {
              lastNotified[panel.id] = size
              if (panel.onResize) notify("resize", panel.id, last == null ? [size] : [size, last])
              if (collapsible && (panel.onCollapse || panel.onExpand)) {
                if (
                  panel.onExpand && (last == null || fuzzyNumbersEqual(last, collapsedSize)) &&
                  !fuzzyNumbersEqual(size, collapsedSize)
                ) notify("expand", panel.id)
                if (
                  panel.onCollapse && (last == null || !fuzzyNumbersEqual(last, collapsedSize)) &&
                  fuzzyNumbersEqual(size, collapsedSize)
                ) notify("collapse", panel.id)
              }
            }
          })
        }

        /** A new layout decided by the group: the eager copy, the painted one, `onLayout` and the panels' callbacks. */
        const commitLayout = (next: ReadonlyArray<number>) => {
          eager = next
          painted = next
          paint()
          scheduleSave()
          if (spec.onLayout) notify("layout", "", next)
          callPanelCallbacks(next)
        }

        const computeUnsafeLayout = (): ReadonlyArray<number> => {
          // The saved layout, when `autoSaveId` is given and the panels have been seen before.
          if (spec.autoSaveId) {
            const state = loadPanelGroupState(spec.autoSaveId, panelDataArray, storage())
            if (state) {
              panelSizeBeforeCollapse = new Map(Object.entries(state.expandToSizes))
              if (Array.isArray(state.layout) && state.layout.length === panelDataArray.length) return state.layout
            }
          }
          return calculateUnsafeDefaultLayout(constraints())
        }

        /** The layout effect that follows (un)registering a panel: a saved or default layout, checked against the constraints. */
        const reconcile = () => {
          const next = validatePanelGroupLayout(computeUnsafeLayout(), constraints())
          if (!areEqual(eager, next)) commitLayout(next)
          else paint()
        }

        // --- the imperative API -------------------------------------------------
        const dataIndex = (id: string) => panelDataArray.findIndex((panel) => panel.id === id)
        const helper = (id: string) => {
          const index = dataIndex(id)
          const isLast = index === panelDataArray.length - 1
          return {
            ...panelDataArray[index]!,
            index,
            isLast,
            panelSize: eager[index],
            pivots: (isLast ? [index - 1, index] : [index, index + 1]) as readonly [number, number]
          }
        }
        const applyDelta = (id: string, delta: number) => {
          const { pivots } = helper(id)
          const next = adjustLayoutByDelta({
            delta,
            initialLayout: eager,
            panelConstraints: constraints(),
            pivotIndices: pivots,
            prevLayout: eager,
            trigger: "imperative-api"
          })
          if (!compareLayouts(eager, next)) commitLayout(next)
        }
        const collapsePanel = (id: string) => {
          const panel = helper(id)
          if (!panel.collapsible) return
          const { collapsedSize = 0, panelSize } = panel
          if (panelSize == null) throw new Error(`Panel size not found for panel "${id}"`)
          if (!fuzzyNumbersEqual(panelSize, collapsedSize)) {
            // The size an `expand()` restores.
            panelSizeBeforeCollapse.set(id, panelSize)
            applyDelta(id, panel.isLast ? panelSize - collapsedSize : collapsedSize - panelSize)
          }
        }
        const expandPanel = (id: string, minSizeOverride?: number) => {
          const panel = helper(id)
          if (!panel.collapsible) return
          const { collapsedSize = 0, panelSize = 0, minSize: minSizeFromProps = 0 } = panel
          const minSize = minSizeOverride ?? minSizeFromProps
          if (fuzzyNumbersEqual(panelSize, collapsedSize)) {
            const prevPanelSize = panelSizeBeforeCollapse.get(id)
            const baseSize = prevPanelSize != null && prevPanelSize >= minSize ? prevPanelSize : minSize
            applyDelta(id, panel.isLast ? panelSize - baseSize : baseSize - panelSize)
          }
        }
        const getPanelSize = (id: string) => {
          const { panelSize } = helper(id)
          if (panelSize == null) throw new Error(`Panel size not found for panel "${id}"`)
          return panelSize
        }
        const isPanelCollapsed = (id: string) => {
          const { collapsedSize = 0, collapsible, panelSize } = helper(id)
          if (panelSize == null) throw new Error(`Panel size not found for panel "${id}"`)
          return collapsible === true && fuzzyNumbersEqual(panelSize, collapsedSize)
        }
        const resizePanelTo = (id: string, unsafePanelSize: number) => {
          const { panelSize, isLast } = helper(id)
          if (panelSize == null) throw new Error(`Panel size not found for panel "${id}"`)
          applyDelta(id, isLast ? panelSize - unsafePanelSize : unsafePanelSize - panelSize)
        }
        const panelHandle = (id: string): ResizablePanelHandle => ({
          collapse: () => collapsePanel(id),
          expand: (minSize) => expandPanel(id, minSize),
          getId: () => id,
          getSize: () => getPanelSize(id),
          isCollapsed: () => isPanelCollapsed(id),
          isExpanded: () => !isPanelCollapsed(id),
          resize: (size) => resizePanelTo(id, size)
        })
        const groupHandle: ResizableGroupHandle = {
          getId: () => spec.groupId,
          getLayout: () => eager,
          setLayout: (unsafeLayout) => {
            const safe = validatePanelGroupLayout(unsafeLayout, constraints())
            if (!areEqual(eager, safe)) commitLayout(safe)
          }
        }
        /** The library re-reads `isPanelExpanded` as `!collapsible || size > collapsedSize`; `isExpanded()` follows it. */
        let announced = new Set<string>()
        const announceRefs = () => {
          const refs = runtime()
          const ids = new Set(panelDataArray.map((panel) => panel.id))
          for (const id of announced) if (!ids.has(id)) refs?.panelRefs.get(id)?.(null)
          for (const id of ids) if (!announced.has(id)) refs?.panelRefs.get(id)?.(panelHandle(id))
          announced = ids
        }

        /** The library's `resizeHandler` for one handle: a delta from a drag or a key. */
        const resize = (handleId: string, event: PointerEvent | KeyboardEvent) => {
          const horizontal = spec.direction === "horizontal"
          let delta = 0
          if (event instanceof KeyboardEvent) {
            const step = event.shiftKey ? 100 : spec.keyboardResizeBy ?? 10
            switch (event.key) {
              case "ArrowDown":
                delta = horizontal ? 0 : step
                break
              case "ArrowLeft":
                delta = horizontal ? -step : 0
                break
              case "ArrowRight":
                delta = horizontal ? step : 0
                break
              case "ArrowUp":
                delta = horizontal ? 0 : -step
                break
              case "End":
                delta = 100
                break
              case "Home":
                delta = -100
                break
            }
          } else if (dragState !== null) {
            const { x, y } = eventCoordinates(event)
            const rect = node.getBoundingClientRect()
            const groupSize = horizontal ? rect.width : rect.height
            delta = (((horizontal ? x : y) - dragState.initialCursorPosition) / groupSize) * 100
          }
          if (horizontal && getComputedStyle(node).direction === "rtl") delta = -delta
          const nextLayout = adjustLayoutByDelta({
            delta,
            initialLayout: dragState?.initialLayout ?? eager,
            panelConstraints: constraints(),
            pivotIndices: pivotIndices(handleId),
            prevLayout: eager,
            trigger: event instanceof KeyboardEvent ? "keyboard" : "mouse-or-touch"
          })
          const layoutChanged = !compareLayouts(eager, nextLayout)
          // The cursor shows a limit once the pointer is dragged past one.
          if (!(event instanceof KeyboardEvent) && prevDelta != delta) {
            prevDelta = delta
            if (!layoutChanged && delta !== 0) {
              panelConstraintFlags.set(
                handleId,
                horizontal
                  ? delta < 0 ? EXCEEDED_HORIZONTAL_MIN : EXCEEDED_HORIZONTAL_MAX
                  : delta < 0
                  ? EXCEEDED_VERTICAL_MIN
                  : EXCEEDED_VERTICAL_MAX
              )
            } else {
              panelConstraintFlags.set(handleId, 0)
            }
          }
          if (layoutChanged) commitLayout(nextLayout)
        }

        const focused = new Set<HTMLElement>()
        const states = new Map<string, "inactive" | "hover" | "drag">()
        const setHandleAttributes = (element: HTMLElement, state: "inactive" | "hover" | "drag") => {
          element.setAttribute("data-resize-handle-state", state)
          const active = state === "drag" ? "pointer" : focused.has(element) ? "keyboard" : null
          if (active === null) element.removeAttribute("data-resize-handle-active")
          else element.setAttribute("data-resize-handle-active", active)
        }

        const register = () => {
          cleanups.forEach((cleanup) => cleanup())
          cleanups = []
          spec.handles.forEach((handle) => {
            const element = handleElement(handle.id)
            if (element === null || handle.disabled === true) return
            let didMove = false
            const setState = (state: "inactive" | "hover" | "drag") => {
              states.set(handle.id, state)
              setHandleAttributes(element, state)
            }
            cleanups.push(
              registerResizeHandle(handle.id, {
                direction: spec.direction,
                element,
                hitAreaMargins: { coarse: handle.coarse ?? 15, fine: handle.fine ?? 5 },
                setResizeHandlerState: (action, isActive, event) => {
                  if (!isActive) return setState("inactive")
                  switch (action) {
                    case "down": {
                      setState("drag")
                      didMove = false
                      const horizontal = spec.direction === "horizontal"
                      dragState = {
                        dragHandleId: handle.id,
                        initialCursorPosition: horizontal ? event!.clientX : event!.clientY,
                        initialLayout: eager
                      }
                      paint()
                      if (handle.onDragging) notify("dragging", handle.id, [], true)
                      if (handle.onPointerDown) notify("pointerdown", handle.id)
                      break
                    }
                    case "move":
                      didMove = true
                      if (states.get(handle.id) !== "drag") setState("hover")
                      resize(handle.id, event!)
                      break
                    case "up":
                      setState("hover")
                      dragState = null
                      paint()
                      if (handle.onDragging) notify("dragging", handle.id, [], false)
                      if (handle.onPointerUp) notify("pointerup", handle.id)
                      if (!didMove && handle.onClick) notify("click", handle.id)
                      break
                  }
                }
              })
            )
          })
        }

        // Keyboard on a handle: the splitter pattern's arrows, Home/End and F6, and Enter to
        // collapse or expand the panel before it. Enter paints the layout without the group
        // deciding it (the library calls only its state setter): the eager layout, `onLayout`
        // and the panels' callbacks stay as they were.
        const onKeyDown = (event: KeyboardEvent) => {
          const target = event.target
          if (!(target instanceof HTMLElement) || event.defaultPrevented) return
          if (target.getAttribute("data-panel-group-id") !== spec.groupId || !target.hasAttribute("data-resize-handle")) return
          const handleId = target.getAttribute("data-panel-resize-handle-id")
          const handle = spec.handles.find((candidate) => candidate.id === handleId)
          if (handle === undefined || handle.disabled === true) return
          const index = spec.handles.indexOf(handle)
          switch (event.key) {
            case "ArrowDown":
            case "ArrowLeft":
            case "ArrowRight":
            case "ArrowUp":
            case "End":
            case "Home":
              event.preventDefault()
              resize(handle.id, event)
              break
            case "F6": {
              event.preventDefault()
              const handles = spec.handles.map((candidate) => handleElement(candidate.id)).filter((x): x is HTMLElement => x !== null)
              const current = handles.indexOf(target)
              const next = event.shiftKey ? (current > 0 ? current - 1 : handles.length - 1) : current + 1 < handles.length ? current + 1 : 0
              handles[next]?.focus()
              break
            }
            case "Enter": {
              event.preventDefault()
              const size = painted[index]
              const { collapsedSize = 0, collapsible, minSize = 0 } = panelDataArray[index] ?? {}
              if (size != null && collapsible) {
                const nextLayout = adjustLayoutByDelta({
                  delta: fuzzyNumbersEqual(size, collapsedSize) ? minSize - collapsedSize : collapsedSize - size,
                  initialLayout: painted,
                  panelConstraints: constraints(),
                  pivotIndices: pivotIndices(handle.id),
                  prevLayout: painted,
                  trigger: "keyboard"
                })
                if (painted !== nextLayout) {
                  painted = nextLayout
                  paint()
                  scheduleSave()
                }
              }
              break
            }
          }
        }
        const handleSpecOf = (element: HTMLElement) =>
          spec.handles.find((candidate) => candidate.id === element.getAttribute("data-panel-resize-handle-id"))
        const onFocusIn = (event: FocusEvent) => {
          if (event.target instanceof HTMLElement && event.target.hasAttribute("data-resize-handle")) {
            focused.add(event.target)
            setHandleAttributes(event.target, states.get(event.target.getAttribute("data-panel-resize-handle-id") ?? "") ?? "inactive")
            const handle = handleSpecOf(event.target)
            if (handle?.onFocus) notify("focus", handle.id)
          }
        }
        const onFocusOut = (event: FocusEvent) => {
          if (event.target instanceof HTMLElement && event.target.hasAttribute("data-resize-handle")) {
            focused.delete(event.target)
            setHandleAttributes(event.target, states.get(event.target.getAttribute("data-panel-resize-handle-id") ?? "") ?? "inactive")
            const handle = handleSpecOf(event.target)
            if (handle?.onBlur) notify("blur", handle.id)
          }
        }

        reconcile()
        register()
        runtime()?.groupRef?.(groupHandle)
        announceRefs()
        node.addEventListener("keydown", onKeyDown)
        node.addEventListener("focusin", onFocusIn)
        node.addEventListener("focusout", onFocusOut)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            node.removeEventListener("keydown", onKeyDown)
            node.removeEventListener("focusin", onFocusIn)
            node.removeEventListener("focusout", onFocusOut)
            cleanups.forEach((cleanup) => cleanup())
            // `unregisterPanel` drops what a panel last reported.
            const refs = runtime()
            refs?.groupRef?.(null)
            for (const id of announced) refs?.panelRefs.get(id)?.(null)
          })
        )
        // New constraints or panels.
        yield* Effect.forkScoped(
          Stream.runForEach(changes, ({ spec: nextSpec }) =>
            Effect.sync(() => {
              const prev = new Map(panelDataArray.map((panel) => [panel.id, panel] as const))
              spec = JSON.parse(nextSpec) as GroupSpec
              const next = sortPanels(spec.panels)
              panelDataArray = next
              const sameIds = next.length === prev.size &&
                next.every((panel, index) => prev.has(panel.id) && [...prev.keys()][index] === panel.id)
              for (const id of prev.keys()) if (!next.some((panel) => panel.id === id)) delete lastNotified[id]
              if (!sameIds) {
                // Panels registered or left: a saved or default layout again.
                reconcile()
              } else {
                // `reevaluatePanelConstraints`: a panel whose limits moved is held to them.
                for (const panel of next) {
                  const before = prev.get(panel.id)
                  if (
                    before !== undefined &&
                    (before.collapsedSize !== panel.collapsedSize || before.collapsible !== panel.collapsible ||
                      before.maxSize !== panel.maxSize || before.minSize !== panel.minSize)
                  ) {
                    const index = dataIndex(panel.id)
                    const prevPanelSize = eager[index]
                    if (prevPanelSize == null) continue
                    const { collapsedSize: prevCollapsedSize = 0, collapsible: prevCollapsible } = before
                    const { collapsedSize: nextCollapsedSize = 0, collapsible: nextCollapsible, maxSize: nextMaxSize = 100, minSize: nextMinSize = 0 } =
                      panel
                    if (prevCollapsible && nextCollapsible && fuzzyNumbersEqual(prevPanelSize, prevCollapsedSize)) {
                      if (!fuzzyNumbersEqual(prevCollapsedSize, nextCollapsedSize)) resizePanelTo(panel.id, nextCollapsedSize)
                    } else if (prevPanelSize < nextMinSize) resizePanelTo(panel.id, nextMinSize)
                    else if (prevPanelSize > nextMaxSize) resizePanelTo(panel.id, nextMaxSize)
                  }
                }
                paint()
              }
              register()
              announceRefs()
            })
          )
        )
      })
    )
)

// -----------------------------------------------------------------------------
// Markup
// -----------------------------------------------------------------------------

type StyleValue = Readonly<Record<string, string | number | undefined>>

export interface ResizablePanelOptions extends PanelConstraints {
  readonly id?: string | undefined
  readonly className?: string | undefined
  /** `order`: where a panel that comes and goes belongs among the others; also part of a saved layout's key. */
  readonly order?: number | undefined
  /** `tagName`: the element, `"div"` by default. */
  readonly tagName?: string | undefined
  /** Merged over the panel's own style (`flex-grow` ...). */
  readonly style?: StyleValue | undefined
  /** A message when the panel's size changes, with the size and the last one reported (`undefined` the first time). */
  readonly onResize?: ((size: number, prevSize: number | undefined) => unknown) | undefined
  readonly onCollapse?: (() => unknown) | undefined
  readonly onExpand?: (() => unknown) | undefined
  /** The imperative handle once the panel is part of the layout, `null` when it leaves: `collapse()`, `expand()`, `resize()`, `getSize()` ... */
  readonly ref?: ((handle: ResizablePanelHandle | null) => void) | undefined
}

export interface ResizableHandleOptions {
  readonly id?: string | undefined
  /** `withHandle`: a small grip in the middle of the separator. */
  readonly withHandle?: boolean | undefined
  readonly className?: string | undefined
  readonly disabled?: boolean | undefined
  readonly hitAreaMargins?: { readonly coarse?: number | undefined; readonly fine?: number | undefined } | undefined
  readonly tagName?: string | undefined
  readonly tabIndex?: number | undefined
  readonly style?: StyleValue | undefined
  /** A message when a drag starts (`true`) and ends (`false`). */
  readonly onDragging?: ((isDragging: boolean) => unknown) | undefined
  readonly onClick?: (() => unknown) | undefined
  readonly onPointerDown?: (() => unknown) | undefined
  readonly onPointerUp?: (() => unknown) | undefined
  readonly onFocus?: (() => unknown) | undefined
  readonly onBlur?: (() => unknown) | undefined
}

export interface ResizableGroupParts<M> {
  /** `<ResizablePanel>`: the panel's `<div>`; chain its children. */
  readonly panel: (options?: ResizablePanelOptions) => ReturnType<Html.H<M>["div"]["attr"]>
  /** `<ResizableHandle>`: the separator between two panels. */
  readonly handle: (options?: ResizableHandleOptions) => ReturnType<Html.H<M>["div"]["attr"]>
}

export interface ResizablePanelGroupOptions<M, C> {
  /** Tells two groups in one view apart (and keeps their ids apart). */
  readonly key?: string | undefined
  readonly direction: "horizontal" | "vertical"
  readonly id?: string | undefined
  readonly className?: string | undefined
  /** How far an arrow key moves a handle, in percent. 10 by default. */
  readonly keyboardResizeBy?: number | undefined
  /** Saves the layout (and what a collapsed panel expands to) under `react-resizable-panels:<autoSaveId>`, and restores it. */
  readonly autoSaveId?: string | undefined
  /** Where `autoSaveId` saves: `localStorage` by default. */
  readonly storage?: ResizableStorage | undefined
  /** A message with the layout (the sizes, in percent) whenever it changes, and once when the panels first lay out. */
  readonly onLayout?: ((layout: ReadonlyArray<number>) => M | undefined) | undefined
  /** `tagName`: the element, `"div"` by default. */
  readonly tagName?: string | undefined
  /** Merged over the group's own style. */
  readonly style?: StyleValue | undefined
  /** The group's imperative handle once it exists, `null` when it leaves: `getLayout()`, `setLayout()`. */
  readonly ref?: ((handle: ResizableGroupHandle | null) => void) | undefined
  /** The panels and handles, in order. */
  readonly view: (group: ResizableGroupParts<M>) => C
}

const clean = <T extends Record<string, unknown>>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T

const withStyle = (builder: any, base: Record<string, string>, extra: StyleValue | undefined) => {
  const merged: Record<string, string> = { ...base }
  for (const [key, value] of Object.entries(extra ?? {})) if (value !== undefined) merged[key] = String(value)
  return builder.style(merged)
}

const ResizableState = Html.component({
  name: "ResizablePanelGroup",
  model: Schema.Struct({}),
  message: ResizableMessage,
  events: ResizableEvents
}).make({
  init: () => ({}),
  update: {
    Notified: ($, notice) => $.emit(ResizableEvents.Notified(notice))
  },
  parts: (p) => ({
    /** The group's element: runs the layout. */
    group: p.part((b: any, config: { readonly groupId: string; readonly spec: string }) =>
      b.onMount(ResizableGroup(config)))
  })
})

/**
 * `<ResizablePanelGroup>`: panels and handles in a flex row or column.
 *
 * ```ts
 * ResizablePanelGroup(h, {
 *   key: "main",
 *   direction: "horizontal",
 *   autoSaveId: "main",
 *   className: "min-h-[200px] max-w-md rounded-lg border",
 *   view: (g) => [
 *     g.panel({ defaultSize: 50 }).children("One"),
 *     g.handle({ withHandle: true }),
 *     g.panel({ defaultSize: 50 }).children("Two")
 *   ]
 * })
 * ```
 */
const ResizablePanelGroup = <M, C>(h: Html.H<M>, options: ResizablePanelGroupOptions<M, C>) => {
  const groupId = options.id ?? h.id("resizable-group", options.key)
  const panels: Array<PanelSpec> = []
  const handles: Array<HandleSpec> = []
  const panelCallbacks = new Map<string, ResizablePanelOptions>()
  const handleCallbacks = new Map<string, ResizableHandleOptions>()
  const tag = (name: string | undefined) => (h as any)[name ?? "div"] ?? h.div
  const parts: ResizableGroupParts<M> = {
    panel: (panelOptions = {}) => {
      const { id, className, order, tagName, style, onResize, onCollapse, onExpand, ref: _ref, ...constraints } = panelOptions
      const panelId = id ?? `${groupId}-panel-${panels.length}`
      panels.push({
        id: panelId,
        idIsFromProps: id !== undefined,
        order: order ?? null,
        onResize: onResize !== undefined,
        onCollapse: onCollapse !== undefined,
        onExpand: onExpand !== undefined,
        ...clean(constraints)
      })
      panelCallbacks.set(panelId, panelOptions)
      // The first paint uses the default size, as the library does before it has a layout.
      const flexGrow = constraints.defaultSize != null ? constraints.defaultSize.toFixed(3) : "1"
      return withStyle(
        tag(tagName)
          .attr("id", panelId)
          .attr("class", className ?? "")
          .attr("data-panel-group-id", groupId)
          .attr("data-panel", "")
          .attr("data-panel-collapsible", constraints.collapsible ? "true" : undefined)
          .attr("data-panel-id", panelId)
          .attr("data-panel-size", parseFloat(flexGrow).toFixed(1)),
        { flexBasis: "0", flexGrow, flexShrink: "1", overflow: "hidden" },
        style
      ) as any
    },
    handle: (handleOptions = {}) => {
      const { id, withHandle, className, disabled = false, hitAreaMargins, tagName, tabIndex = 0, style } = handleOptions
      const handleId = id ?? `${groupId}-handle-${handles.length}`
      handles.push(
        clean({
          id: handleId,
          disabled: disabled || undefined,
          coarse: hitAreaMargins?.coarse,
          fine: hitAreaMargins?.fine,
          onDragging: handleOptions.onDragging !== undefined,
          onClick: handleOptions.onClick !== undefined,
          onPointerDown: handleOptions.onPointerDown !== undefined,
          onPointerUp: handleOptions.onPointerUp !== undefined,
          onFocus: handleOptions.onFocus !== undefined,
          onBlur: handleOptions.onBlur !== undefined
        }) as HandleSpec
      )
      handleCallbacks.set(handleId, handleOptions)
      return withStyle(
        tag(tagName)
          .attr(
            "class",
            cn(
              "relative flex w-px items-center justify-center bg-border",
              "after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2",
              "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary focus-visible:ring-offset-1",
              "data-[panel-group-direction=vertical]:h-px data-[panel-group-direction=vertical]:w-full",
              "data-[panel-group-direction=vertical]:after:left-0 data-[panel-group-direction=vertical]:after:h-1",
              "data-[panel-group-direction=vertical]:after:w-full data-[panel-group-direction=vertical]:after:-translate-y-1/2",
              "data-[panel-group-direction=vertical]:after:translate-x-0 [&[data-panel-group-direction=vertical]>div]:rotate-90",
              className
            )
          )
          .attr("id", id)
          .attr("role", "separator")
          .attr("tabindex", String(tabIndex))
          .attr("data-panel-group-direction", options.direction)
          .attr("data-panel-group-id", groupId)
          .attr("data-resize-handle", "")
          .attr("data-panel-resize-handle-enabled", disabled ? "false" : "true")
          .attr("data-panel-resize-handle-id", handleId)
          .attr("data-resize-handle-state", "inactive"),
        { touchAction: "none", userSelect: "none" },
        style
      ).children(
        withHandle
          ? h.div
            .attr("class", "z-10 flex h-4 w-3 items-center justify-center rounded-sm border border-border bg-background")
            .children(Icon(h, GripVertical, { className: "h-2.5 w-2.5 text-muted-foreground" }))
          : null
      ) as any
    }
  }
  const content = options.view(parts)
  const spec: GroupSpec = {
    groupId,
    direction: options.direction,
    keyboardResizeBy: options.keyboardResizeBy ?? null,
    autoSaveId: options.autoSaveId ?? null,
    onLayout: options.onLayout !== undefined,
    panels,
    handles
  }
  // What the mount calls: read when it does, so a new render's functions are the ones it finds.
  runtimes.set(groupId, {
    storage: options.storage,
    groupRef: options.ref,
    panelRefs: new Map(
      [...panelCallbacks].flatMap(([id, panelOptions]) => (panelOptions.ref === undefined ? [] : [[id, panelOptions.ref] as const]))
    )
  })
  const dispatch = ({ kind, id, values, flag }: { kind: string; id: string; values: ReadonlyArray<number>; flag: boolean }) => {
    const panel = panelCallbacks.get(id)
    const handle = handleCallbacks.get(id)
    switch (kind) {
      case "layout":
        return options.onLayout?.(values)
      case "resize":
        return panel?.onResize?.(values[0]!, values[1])
      case "collapse":
        return panel?.onCollapse?.()
      case "expand":
        return panel?.onExpand?.()
      case "dragging":
        return handle?.onDragging?.(flag)
      case "click":
        return handle?.onClick?.()
      case "pointerdown":
        return handle?.onPointerDown?.()
      case "pointerup":
        return handle?.onPointerUp?.()
      case "focus":
        return handle?.onFocus?.()
      case "blur":
        return handle?.onBlur?.()
    }
    return undefined
  }
  return ResizableState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    onEmit: { Notified: (notice: any) => dispatch(notice) as any },
    view: (group: any) =>
      withStyle(
        group.group(
          tag(options.tagName)
            .attr("class", cn("flex h-full w-full data-[panel-group-direction=vertical]:flex-col", options.className))
            .attr("id", options.id)
            .attr("data-panel-group", "")
            .attr("data-panel-group-direction", options.direction)
            .attr("data-panel-group-id", groupId),
          { groupId, spec: JSON.stringify(spec) }
        ),
        {
          display: "flex",
          flexDirection: options.direction === "horizontal" ? "row" : "column",
          height: "100%",
          overflow: "hidden",
          width: "100%"
        },
        options.style
      ).children(content as any)
  } as any)
}

export { ResizablePanelGroup }
