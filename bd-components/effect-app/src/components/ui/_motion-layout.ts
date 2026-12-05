/**
 * motion's projection engine for Effect UI: `layoutId` and `layout` exactly
 * as motion/react runs them.
 *
 * `src/lib/motion.ts` approximates a shared layout with a translate and scale
 * FLIP. motion/react does more: the box is mixed in layout space with scale
 * correction for border radius and shadows, and the shared element
 * crossfades. This file runs the same `HTMLProjectionNode` and
 * `HTMLVisualElement` (the classes behind `animateLayout()` in vanilla
 * motion), so a mid-flight frame is the same.
 *
 * | motion/react                          | here                                              |
 * | :------------------------------------ | :------------------------------------------------ |
 * | `<motion.span layoutId="id">`         | `h.span.onMount(layoutMotion({ layoutId: "id" }))`|
 * | `<motion.li layout="position">`       | `h.li.onMount(layoutMotion({ layout: "position" }))` |
 *
 * React reads each box before a render (`getSnapshotBeforeUpdate`) and
 * resolves the change after the commit (`componentDidUpdate`). Effect UI
 * renders without those hooks, so the same two points are made here:
 * a capture listener on the input that causes the change reads every box
 * (`willUpdate`), and a MutationObserver on the document resolves it in the
 * microtask that follows the DOM patch (`didUpdate`), before the next paint.
 * Input types: `click` and `keydown` by default; hover-driven changes name
 * `pointerover` too.
 *
 * An element takes one mount. `layoutMotion` also runs `initial`, `animate`
 * and `transition` for the element, through the same visual element, so the
 * projection transform and a scale or opacity animation compose as in
 * motion/react.
 */
import {
  animate,
  HTMLProjectionNode,
  HTMLVisualElement,
  visualElementStore,
  type DOMKeyframesDefinition,
  type Transition as MotionTransition
} from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"

import { lagged } from "@/lib/motion"

type Transition = MotionTransition & Record<string, unknown>
type Target = DOMKeyframesDefinition & Record<string, unknown>

export interface LayoutMotionOptions {
  /** Elements with the same id share a layout: the new one animates from the old one's box. */
  readonly layoutId?: string | undefined
  /** `layout` or `layout="position" | "size" | "preserve-aspect"`: follow layout changes. */
  readonly layout?: boolean | "position" | "size" | "preserve-aspect" | undefined
  /** The layout transition (`transition={{ layout: ... }}` or the element's `transition`). */
  readonly layoutTransition?: Transition | undefined
  /** `false`: a shared element does not crossfade. */
  readonly crossfade?: boolean | undefined
  /** Runs once on mount, before `animate`. */
  readonly initial?: Target | false | undefined
  readonly animate?: Target | undefined
  readonly transition?: Transition | undefined
  /** Input types that may change the layout; each reads every box before it is handled. */
  readonly events?: ReadonlyArray<string> | undefined
}

// -----------------------------------------------------------------------------
// the tree
// -----------------------------------------------------------------------------

type ProjectionNode = InstanceType<typeof HTMLProjectionNode> & { isPresent?: boolean }

const nodes = new Map<Element, ProjectionNode>()
const listened = new Set<string>()
let observing = false
let pending = false
let fallback: ReturnType<typeof setTimeout> | undefined

const anyRoot = () => {
  for (const node of nodes.values()) return node.root
  return undefined
}

/** `didUpdate`: resolve every box read since the last `snapshot`. */
const commit = () => {
  if (fallback !== undefined) clearTimeout(fallback)
  fallback = undefined
  if (!pending) return
  pending = false
  anyRoot()?.didUpdate()
}

/** `willUpdate`: read every layout box before the input is handled. */
const snapshot = () => {
  for (const [element, node] of nodes) {
    if (element.isConnected) node.willUpdate()
  }
  pending = true
  // An input that changes nothing never patches the DOM: close the update
  // anyway, a few frames later.
  if (fallback !== undefined) clearTimeout(fallback)
  fallback = setTimeout(commit, 100)
}

const install = (events: ReadonlyArray<string>) => {
  if (typeof document === "undefined") return
  for (const type of events) {
    if (listened.has(type)) continue
    listened.add(type)
    document.addEventListener(type, snapshot, { capture: true, passive: true })
  }
  if (!observing) {
    observing = true
    new MutationObserver(commit).observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true
    })
  }
}

const createVisualElement = () =>
  new HTMLVisualElement({
    props: {},
    presenceContext: null,
    visualState: {
      latestValues: {},
      renderState: { transform: {}, transformOrigin: {}, style: {}, vars: {} }
    }
  } as never, { allowProjection: true } as never)

const parentOf = (element: Element): ProjectionNode | undefined => {
  let ancestor = element.parentElement
  while (ancestor) {
    const node = nodes.get(ancestor)
    if (node?.instance) return node
    ancestor = ancestor.parentElement
  }
  return undefined
}

const lagTransition = <T extends object | undefined>(transition: T): T => (transition === undefined ? transition : lagged(transition))

const nodeOptions = (options: LayoutMotionOptions) => ({
  layoutId: options.layoutId,
  layout: options.layout !== undefined && options.layout !== false ? true : undefined,
  animationType: options.layout === undefined || options.layout === true || options.layout === false
    ? "both" as const
    : options.layout,
  // React starts the projection animation `reactLag()` after the event.
  transition: lagTransition(options.layoutTransition ?? options.transition),
  crossfade: options.crossfade
})

// -----------------------------------------------------------------------------
// attach
// -----------------------------------------------------------------------------

export interface LayoutHandle {
  /** New options for the element (a changed `layoutId` or transition). */
  readonly update: (options: LayoutMotionOptions) => void
  /**
   * `AnimatePresence` tells an exiting child it is no longer present: a
   * shared element then hands the shared layout to the next one in line.
   */
  readonly setPresent: (present: boolean) => void
  readonly dispose: () => void
}

/**
 * Puts `node` in the projection tree. Run the element's first `animate()`
 * before this, so the projection and the element's own values share one
 * visual element (a scale or opacity animation composes with the layout
 * transform, as in motion/react).
 */
export const attachLayout = (node: HTMLElement, options: LayoutMotionOptions): LayoutHandle => {
  install(options.events ?? ["click", "keydown"])
  const visualElement = (visualElementStore.get(node) as HTMLVisualElement | undefined) ?? createVisualElement()
  if (node.style.transform && Object.keys(visualElement.latestValues).length === 0) node.style.transform = ""
  const projection: ProjectionNode = new HTMLProjectionNode(visualElement.latestValues, parentOf(node) as never)
  ;(visualElement as { projection?: unknown }).projection = projection
  projection.setOptions({ ...nodeOptions(options), visualElement } as never)
  projection.mount(node)
  nodes.set(node, projection)
  // The element was added by a patch: resolve it in the same microtask.
  pending = true
  commit()
  return {
    update: (next) => projection.setOptions({ ...nodeOptions(next), visualElement } as never),
    setPresent: (present) => {
      if (projection.isPresent === present) return
      projection.isPresent = present
      if (!present) projection.relegate()
    },
    dispose: () => {
      nodes.delete(node)
      projection.unmount()
    }
  }
}

// -----------------------------------------------------------------------------
// the mount
// -----------------------------------------------------------------------------

const LayoutMount = Mount.make(
  "LayoutMotion",
  { args: { spec: Schema.String } },
  (node: unknown, { spec }, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let current = JSON.parse(spec) as LayoutMotionOptions

      // The element's own animation values live on its visual element, as in
      // motion/react: animate through it first, then project it.
      const instant = { duration: 0 } as const
      if (current.initial !== undefined && current.initial !== false) {
        animate(node, current.initial as DOMKeyframesDefinition, instant as never)
        if (current.animate !== undefined) {
          animate(node, current.animate as DOMKeyframesDefinition, lagged(current.transition ?? {}) as never)
        }
      } else if (current.animate !== undefined) {
        animate(node, current.animate as DOMKeyframesDefinition, instant as never)
      }

      const handle = attachLayout(node, current)
      yield* Effect.addFinalizer(() => Effect.sync(handle.dispose))
      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          current = JSON.parse(next) as LayoutMotionOptions
          handle.update(current)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/** The mount for an element with `layoutId` or `layout`. */
export const layoutMotion = (options: LayoutMotionOptions) => LayoutMount({ spec: JSON.stringify(options) })
