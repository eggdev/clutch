/**
 * Motion for Effect UI components.
 *
 * The original components use `motion/react`. These helpers give the same
 * animations without React: they run motion's own vanilla `animate()` (the
 * same spring and tween engine, same version) from Effect UI mounts.
 *
 * | motion/react                              | here                                                   |
 * | :---------------------------------------- | :----------------------------------------------------- |
 * | `<motion.div initial animate transition>` | `h.div.style(firstStyle(o)).onMount(motion(o))`        |
 * | `layoutId="tab-indicator"`                | `motion({ layoutId: "tab-indicator", ... })`           |
 * | `layout`                                  | `motion({ layout: deps, ... })`, deps change → FLIP     |
 * | `whileHover` / `whileTap`                 | `motion({ whileHover, whileTap, ... })`                |
 * | `<AnimatePresence>` + `exit`              | `Presence(h, { key, props: presence(o), view: ... })`  |
 * | `useReducedMotion()`                      | `reducedMotion()`                                      |
 *
 * An element takes one mount, so put every motion option for an element in
 * one `motion(...)` call. Render the element with `firstStyle(options)` so
 * its first paint matches what motion/react renders before hydration.
 */
import {
  animate,
  hover,
  press,
  type AnimationPlaybackControls,
  type DOMKeyframesDefinition,
  type Transition as MotionTransition
} from "motion"
import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

/** A motion target, as in `animate={{ opacity: 1, y: 0 }}`. */
export type Target = DOMKeyframesDefinition & Record<string, unknown>

/** A motion transition, as in `transition={{ type: "spring", stiffness: 500 }}`. */
export type Transition = MotionTransition & Record<string, unknown>

export const springInteraction = {
  type: "spring" as const,
  stiffness: 500,
  damping: 35
}

export const springStateChange = {
  type: "spring" as const,
  stiffness: 400,
  damping: 30
}

export interface MotionOptions {
  /** Where the element starts. `false` starts at `animate` with no animation. */
  readonly initial?: Target | false | undefined
  readonly animate?: Target | undefined
  readonly transition?: Transition | undefined
  /** Shared layout: an element with the same id animates from the last one's box. */
  readonly layoutId?: string | undefined
  /**
   * Layout animation: when this value changes between renders, the element
   * animates from its previous box to its new one. Pass what the layout
   * depends on, such as `String(expanded)`. `true` animates on every
   * resize the element sees.
   */
  readonly layout?: string | number | boolean | undefined
  /** The transition for layout animations, when it differs from `transition`. */
  readonly layoutTransition?: Transition | undefined
  readonly whileHover?: Target | undefined
  readonly whileTap?: Target | undefined
}

// -----------------------------------------------------------------------------
// React's commit latency
// -----------------------------------------------------------------------------

/**
 * After a discrete input event React renders, commits, runs layout effects
 * and flushes passive effects in one microtask, so motion/react creates the
 * animations of that render `render + commit` after the event. The Effect
 * runtime applies the same update inline, and `afterCommit` starts the
 * animation in the microtask that follows its flush: the same moment, less
 * what React still spends beyond the port's flush. `reactSlowdown` times the
 * flush's length (click to end of dispatch) is that remainder, added to the
 * delay.
 *
 * Fitted against production React, the build `compare.mjs` runs against. The
 * dev server's renders took 2.2 to 2.5 times the port's flush, which is where
 * an earlier 0.8 came from; production's take about as long as the flush.
 * Both pages ran the same clicks and keys, interleaved run by run so machine
 * load cancels. A hook on motion's `createdAt` (the moment an animation is
 * made) gave each page's start in ms after the event. The error is port start
 * minus production start, median of 10 runs per action over 16 actions in
 * ix-filter-grid, code-tabs, tabs-subtle, ix-show-more and ix-lightbox:
 *
 * | multiplier | rms, 16 actions | rms, without ix-lightbox open | mean, without ix-lightbox open |
 * | ---------: | --------------: | ----------------------------: | ------------------------------: |
 * |        0.0 |         1.04 ms |                       0.61 ms |                        -0.20 ms |
 * |        0.1 |         1.03 ms |                       0.58 ms |                        +0.05 ms |
 * |        0.4 |         1.41 ms |                       1.15 ms |                        +0.78 ms |
 * |        0.8 |         2.37 ms |                       2.29 ms |                        +1.76 ms |
 *
 * The first open of ix-lightbox starts 3.4 ms after production at every
 * multiplier (the cause is not established), so it is kept out of the
 * right-hand columns. The error between 0 and 0.15 is flat: the residual,
 * about 1 ms either way per action, is below one frame and below production's
 * own run-to-run spread (about 3.5 ms in ix-filter-grid). Gesture animations
 * (`whileHover`, `whileTap`) and calls React makes directly in an event
 * handler do not go through a render and are not lagged.
 */
export const reactSlowdown = 0.1

let inputAt = -Infinity
let inInput = false
let inputChannel: MessageChannel | undefined

const markInput = () => {
  inputAt = performance.now()
  inInput = true
  if (typeof MessageChannel === "undefined") {
    setTimeout(() => (inInput = false), 0)
    return
  }
  if (inputChannel === undefined) {
    inputChannel = new MessageChannel()
    inputChannel.port1.onmessage = () => {
      inInput = false
    }
  }
  inputChannel.port2.postMessage(0)
}

if (typeof document !== "undefined") {
  for (const type of ["pointerdown", "pointerup", "click", "dblclick", "keydown", "keyup", "input", "change", "submit"]) {
    document.addEventListener(type, markInput, { capture: true, passive: true })
  }
}

/** Milliseconds React would still spend on the render that the current input caused. */
export const reactLag = (): number => (inInput ? reactSlowdown * (performance.now() - inputAt) : 0)

const reservedTransitionKeys = new Set([
  "type", "duration", "delay", "ease", "times", "bounce", "stiffness", "damping", "mass", "velocity",
  "restSpeed", "restDelta", "repeat", "repeatType", "repeatDelay", "from", "visualDuration", "onUpdate",
  "onComplete", "onPlay", "onStop", "onRepeat", "driver", "inherit", "delayChildren",
  "staggerChildren", "staggerDirection", "when", "default", "startTime", "isSync", "elapsed", "keyframes"
])

const withLag = (own: Record<string, unknown>): Record<string, unknown> => {
  const base = typeof own.delay === "number" ? own.delay : 0
  const out: Record<string, unknown> = { ...own }
  // A getter: motion reads `delay` when the animation starts, which for a
  // projection (layout) animation is after this transition was handed over.
  Object.defineProperty(out, "delay", { get: () => base + reactLag() / 1000, enumerable: true, configurable: true })
  return out
}

/**
 * The transition with React's commit latency (`reactLag()`) added to every
 * delay, the top-level one and those of per-property transitions
 * (`{ ...SPRING, "--veil-clear": SMALL }`). It is read when the animation
 * starts, so start it where the render's effect would run: see `afterCommit`.
 */
export const lagged = <T extends object | undefined>(transition: T): T => {
  const source = (transition ?? {}) as Record<string, unknown>
  const out = withLag(source)
  for (const [key, value] of Object.entries(source)) {
    if (reservedTransitionKeys.has(key) || value === null || typeof value !== "object" || Array.isArray(value)) continue
    out[key] = withLag(value as Record<string, unknown>)
  }
  return out as T
}

/**
 * Starts an animation as React's passive effect would: after the whole
 * render of the input that caused it. `begin` runs in the microtask that
 * follows the Effect runtime's flush and should pass its transition through
 * `lagged`. Outside an input event it runs at once. The returned controls
 * forward `stop`, `cancel`, `complete`, `pause`, `play` and `finished` to
 * the animation once it exists.
 */
export const afterCommit = (begin: () => AnimationPlaybackControls): AnimationPlaybackControls => {
  if (!inInput) return begin()
  let real: AnimationPlaybackControls | undefined
  let stopped = false
  let settle: () => void = () => undefined
  const finished = new Promise<void>((resolve) => {
    settle = resolve
  })
  queueMicrotask(() => {
    if (stopped) return settle()
    real = begin()
    real.finished.then(settle, settle)
  })
  const proxy = {
    stop: () => {
      stopped = true
      real?.stop()
      settle()
    },
    cancel: () => {
      stopped = true
      real?.cancel()
      settle()
    },
    complete: () => real?.complete(),
    pause: () => real?.pause(),
    play: () => real?.play(),
    finished,
    then: (resolve?: () => unknown, reject?: () => unknown) => finished.then(resolve, reject),
    get time() {
      return real?.time ?? 0
    },
    set time(value: number) {
      if (real !== undefined) real.time = value
    },
    get speed() {
      return real?.speed ?? 1
    },
    set speed(value: number) {
      if (real !== undefined) real.speed = value
    },
    get duration() {
      return real?.duration ?? 0
    },
    get state() {
      return real?.state ?? "running"
    }
  }
  return proxy as unknown as AnimationPlaybackControls
}

// -----------------------------------------------------------------------------
// React's task chain for updates outside a discrete event
// -----------------------------------------------------------------------------

const hopQueue: Array<() => void> = []
let hopChannel: MessageChannel | undefined

/**
 * Runs `fn` after `hops` browser tasks, as React's scheduler would. A state
 * update made outside a discrete event (an IntersectionObserver or timer
 * callback, a frame) renders in one scheduler task and flushes its passive
 * effects in the next, each a `MessageChannel` message, so an effect that
 * starts a loop or an animation (`useEffect(() => requestAnimationFrame(tick))`)
 * runs two tasks after the callback that set the state, and a frame can land
 * in between. The Effect runtime applies the same update inline. Use
 * `afterReact(fn)` to start what such an effect starts: 2 hops is
 * "state, render, passive effect".
 */
export const afterReact = (fn: () => void, hops = 2): void => {
  if (typeof MessageChannel === "undefined") {
    setTimeout(fn, 0)
    return
  }
  if (hopChannel === undefined) {
    hopChannel = new MessageChannel()
    hopChannel.port1.onmessage = () => {
      const next = hopQueue.shift()
      next?.()
    }
  }
  const channel = hopChannel
  const step = (left: number) => {
    hopQueue.push(left <= 1 ? fn : () => step(left - 1))
    channel.port2.postMessage(0)
  }
  step(Math.max(1, hops))
}

// -----------------------------------------------------------------------------
// First paint
// -----------------------------------------------------------------------------

const transformOrder = [
  "transformPerspective",
  "x",
  "y",
  "z",
  "translateX",
  "translateY",
  "translateZ",
  "scale",
  "scaleX",
  "scaleY",
  "rotate",
  "rotateX",
  "rotateY",
  "rotateZ",
  "skew",
  "skewX",
  "skewY"
] as const

const transformFunction: Record<string, string> = {
  x: "translateX",
  y: "translateY",
  z: "translateZ",
  transformPerspective: "perspective"
}

const unitless = new Set([
  "opacity",
  "zIndex",
  "fontWeight",
  "lineHeight",
  "flex",
  "flexGrow",
  "flexShrink",
  "order",
  "scale",
  "scaleX",
  "scaleY",
  "pathLength",
  "pathOffset",
  "pathSpacing"
])

const transformUnit = (name: string, value: number) =>
  name.startsWith("scale")
    ? String(value)
    : name.startsWith("rotate") || name.startsWith("skew")
    ? `${value}deg`
    : `${value}px`

const finalValue = (value: unknown): unknown => (Array.isArray(value) ? value[value.length - 1] : value)
const firstValue = (value: unknown): unknown => (Array.isArray(value) ? value[0] : value)

const kebab = (name: string) => (name.startsWith("--") ? name : name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`))

/**
 * The CSS that motion/react renders for a target: transforms in motion's
 * order (`translateX(…) translateY(…) scale(…)`), numbers in px except for
 * unitless properties. Keyframe arrays use their first value.
 */
export const targetStyle = (
  target: Target | undefined,
  pick: (value: unknown) => unknown = firstValue
): Record<string, string> => {
  if (target === undefined) return {}
  const style: Record<string, string> = {}
  const transforms: Array<string> = []
  for (const name of transformOrder) {
    if (!(name in target)) continue
    const raw = pick(target[name])
    if (raw === undefined || raw === null) continue
    const value = typeof raw === "number" ? transformUnit(name, raw) : String(raw)
    transforms.push(`${transformFunction[name] ?? name}(${value})`)
  }
  for (const [name, raw0] of Object.entries(target)) {
    if ((transformOrder as ReadonlyArray<string>).includes(name)) continue
    if (name === "transition" || name === "transitionEnd") continue
    if (name === "pathLength" || name === "pathOffset" || name === "pathSpacing") continue
    const raw = pick(raw0)
    if (raw === undefined || raw === null) continue
    style[kebab(name)] = typeof raw === "number" && !unitless.has(name) ? `${raw}px` : String(raw)
  }
  if (transforms.length > 0) style.transform = transforms.join(" ")
  return style
}

/**
 * The inline style for an element's first paint: `initial`, or `animate`
 * when `initial` is `false` or absent. Pass to `.style(...)`.
 */
export const firstStyle = (options: MotionOptions): Record<string, string> =>
  options.initial === false || options.initial === undefined
    ? targetStyle(options.animate, finalValue)
    : targetStyle(options.initial)

// -----------------------------------------------------------------------------
// Reduced motion
// -----------------------------------------------------------------------------

/** `useReducedMotion()`: whether the user asked for less motion. */
export const reducedMotion = (): boolean =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false

// -----------------------------------------------------------------------------
// Shared layout registry (layoutId)
// -----------------------------------------------------------------------------

interface Box {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

const layoutBoxes = new Map<string, { readonly box: Box; readonly node: Element }>()

// A shared-layout switch is almost always caused by input. Re-measure every
// live shared element just before the input is handled, so a FLIP starts
// from where the old element really was even if the page moved since it
// mounted (fonts loading, content above it growing).
let refreshInstalled = false
const installRefresh = () => {
  if (refreshInstalled || typeof document === "undefined") return
  refreshInstalled = true
  const refresh = () => {
    for (const [id, entry] of layoutBoxes) {
      if (entry.node.isConnected) layoutBoxes.set(id, { box: measure(entry.node), node: entry.node })
    }
  }
  for (const type of ["pointerdown", "keydown", "focusin"]) {
    document.addEventListener(type, refresh, { capture: true, passive: true })
  }
}

/** The element's layout box in page coordinates, ignoring its own transform. */
const measure = (node: Element): Box => {
  const element = node as HTMLElement
  const saved = element.style.transform
  element.style.transform = "none"
  const rect = element.getBoundingClientRect()
  element.style.transform = saved
  return {
    left: rect.left + window.scrollX,
    top: rect.top + window.scrollY,
    width: rect.width,
    height: rect.height
  }
}

const sameBox = (a: Box, b: Box) =>
  Math.abs(a.left - b.left) < 0.5 &&
  Math.abs(a.top - b.top) < 0.5 &&
  Math.abs(a.width - b.width) < 0.5 &&
  Math.abs(a.height - b.height) < 0.5

/** Animates `node` from `from` to its current layout box (FLIP). */
const flip = (node: Element, from: Box, transition: Transition | undefined): AnimationPlaybackControls | undefined => {
  const to = measure(node)
  if (sameBox(from, to) || to.width === 0 || to.height === 0) return undefined
  const x = from.left + from.width / 2 - (to.left + to.width / 2)
  const y = from.top + from.height / 2 - (to.top + to.height / 2)
  const scaleX = from.width / to.width
  const scaleY = from.height / to.height
  const keyframes: Record<string, [number, number]> = { x: [x, 0], y: [y, 0] }
  if (Math.abs(scaleX - 1) > 0.001) keyframes.scaleX = [scaleX, 1]
  if (Math.abs(scaleY - 1) > 0.001) keyframes.scaleY = [scaleY, 1]
  return afterCommit(() => animate(node, keyframes as DOMKeyframesDefinition, lagged(transition ?? defaultLayoutTransition) as never))
}

// motion/react's default layout transition.
const defaultLayoutTransition: Transition = { type: "spring", duration: 0.8, bounce: 0.25 } as Transition

// -----------------------------------------------------------------------------
// The mount
// -----------------------------------------------------------------------------

const decode = (spec: string): MotionOptions => JSON.parse(spec) as MotionOptions

const stableJson = (value: unknown): string => JSON.stringify(value ?? null)

const MotionMount = Mount.make(
  "Motion",
  { args: { spec: Schema.String } },
  (node: unknown, { spec }, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof Element)) return Component.noop
      let current = decode(spec)
      let controls: AnimationPlaybackControls | undefined
      let lastBox: Box | undefined
      let hovering = false
      let pressing = false

      const instant = { duration: 0 } as const
      // `commit`: the animation comes from a render (an `animate` prop change
      // or the first one), so it starts after React's commit latency;
      // gestures start at the event.
      const run = (target: Target | undefined, transition: Transition | undefined, commit = true) => {
        if (target === undefined) return
        const resolved = (transition ?? current.transition ?? {}) as Transition
        controls = commit
          ? afterCommit(() => animate(node, target as DOMKeyframesDefinition, lagged(resolved) as never))
          : animate(node, target as DOMKeyframesDefinition, resolved as never)
      }

      // motion/react returns a gesture's values to the base: \`animate\`, else
      // \`initial\`, else what the element had before any gesture.
      const gestureKeys = [...Object.keys(current.whileHover ?? {}), ...Object.keys(current.whileTap ?? {})]
      const computed = gestureKeys.length > 0 ? getComputedStyle(node) : undefined
      const baseline: Record<string, unknown> = {}
      for (const key of gestureKeys) {
        if (key === "transition") continue
        const initial = current.initial === false ? undefined : (current.initial as Record<string, unknown> | undefined)?.[key]
        baseline[key] = initial !== undefined
          ? finalValue(initial)
          : /^(scale|scaleX|scaleY)$/.test(key)
          ? 1
          : /^(x|y|z|translateX|translateY|translateZ|rotate|rotateX|rotateY|rotateZ|skew|skewX|skewY)$/.test(key)
          ? 0
          : computed?.getPropertyValue(kebab(key)) || undefined
      }
      const restTarget = (): Target | undefined => {
        const base = { ...baseline, ...(current.animate ?? {}) } as Target
        if (pressing && current.whileTap) return { ...base, ...current.whileTap }
        if (hovering && current.whileHover) return { ...base, ...current.whileHover }
        return Object.keys(base).length > 0 ? base : undefined
      }

      // Enter: jump to `initial` (keeping motion's own value cache in step
      // with the inline first style), then animate to `animate`.
      if (current.initial !== false && current.initial !== undefined) {
        animate(node, current.initial as DOMKeyframesDefinition, instant as never)
        run(current.animate, current.transition)
      } else if (current.animate !== undefined) {
        animate(node, current.animate as DOMKeyframesDefinition, instant as never)
      }

      // Shared layout.
      if (current.layoutId !== undefined) {
        installRefresh()
        const previous = layoutBoxes.get(current.layoutId)
        if (previous !== undefined && previous.node !== node) {
          flip(node, previous.box, current.layoutTransition ?? current.transition)
        }
        layoutBoxes.set(current.layoutId, { box: measure(node), node })
      }
      if (current.layout !== undefined && current.layout !== false) lastBox = measure(node)

      // Gestures.
      const cleanups: Array<() => void> = []
      if (current.whileHover !== undefined) {
        cleanups.push(
          hover(node, () => {
            hovering = true
            run(restTarget(), current.transition, false)
            return () => {
              hovering = false
              run(restTarget(), current.transition, false)
            }
          })
        )
      }
      if (current.whileTap !== undefined) {
        cleanups.push(
          press(node, () => {
            pressing = true
            run(restTarget(), current.transition, false)
            return () => {
              pressing = false
              run(restTarget(), current.transition, false)
            }
          })
        )
      }

      // `layout: true` follows every resize.
      let observer: ResizeObserver | undefined
      if (current.layout === true && typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => {
          if (lastBox === undefined) return
          const from = lastBox
          lastBox = measure(node)
          flip(node, from, current.layoutTransition ?? current.transition)
        })
        observer.observe(node)
      }

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          for (const cleanup of cleanups) cleanup()
          observer?.disconnect()
          if (current.layoutId !== undefined && node.isConnected) {
            layoutBoxes.set(current.layoutId, { box: measure(node), node })
          }
        })
      )

      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          const previous = current
          current = decode(next)
          if (stableJson(previous.animate) !== stableJson(current.animate)) {
            run(restTarget(), current.transition)
          }
          if (current.layoutId !== undefined) {
            const entry = layoutBoxes.get(current.layoutId)
            if (entry !== undefined && entry.node !== node) {
              flip(node, entry.box, current.layoutTransition ?? current.transition)
            }
            layoutBoxes.set(current.layoutId, { box: measure(node), node })
          }
          if (current.layout !== undefined && current.layout !== false && current.layout !== true) {
            if (lastBox !== undefined && stableJson(previous.layout) !== stableJson(current.layout)) {
              const from = lastBox
              lastBox = measure(node)
              flip(node, from, current.layoutTransition ?? current.transition)
            } else {
              lastBox = measure(node)
            }
          }
        })
      )
      controls?.stop()
      return Component.noop
    }).pipe(Effect.scoped)
)

/**
 * The mount for a motion element: `h.div.style(firstStyle(o)).onMount(motion(o))`.
 */
export const motion = (options: MotionOptions) => MotionMount({ spec: JSON.stringify(options) })

/**
 * Applies `firstStyle` and the `motion` mount to a builder in one call:
 * `motionEl(h.div.class("…"), { initial, animate, transition })`.
 */
export const motionEl = <B extends { style: (s: Record<string, string>) => B; onMount: (m: any) => any }>(
  builder: B,
  options: MotionOptions
): B => builder.style(firstStyle(options)).onMount(motion(options)) as B

// -----------------------------------------------------------------------------
// Presence (AnimatePresence + exit)
// -----------------------------------------------------------------------------

const PresenceMessage = UiSchema.TaggedEnum({
  Entered: {},
  Exited: {}
})

const PresenceEvents = UiSchema.TaggedEnum({
  ExitComplete: {}
})

const PresenceArgs = { present: Schema.Boolean, spec: Schema.String }

const PresenceMount = Mount.makeStream(
  "Presence",
  { args: PresenceArgs },
  (node: unknown, args, changes) =>
    Stream.callback<typeof PresenceMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof Element)) return
        const send = (message: typeof PresenceMessage.Type) => {
          Queue.offerUnsafe(queue, message)
        }
        let current = args
        let options = decode(args.spec) as PresenceOptions
        let controls: AnimationPlaybackControls | undefined
        let generation = 0

        const enter = (fromInitial: boolean) => {
          const id = ++generation
          if (fromInitial && options.initial !== false && options.initial !== undefined) {
            animate(node, options.initial as DOMKeyframesDefinition, { duration: 0 } as never)
          }
          if (options.animate !== undefined) {
            controls = afterCommit(() => animate(node, options.animate as DOMKeyframesDefinition, lagged(options.transition ?? {}) as never))
          }
          if (id === generation) send(PresenceMessage.Entered())
        }
        const exit = () => {
          const id = ++generation
          const target = options.exit
          if (target === undefined) {
            send(PresenceMessage.Exited())
            return
          }
          const { transition: own, ...keyframes } = target as Target & { transition?: Transition }
          const transition = own ?? options.exitTransition ?? options.transition ?? {}
          controls = afterCommit(() => animate(node, keyframes as DOMKeyframesDefinition, lagged(transition) as never))
          controls.finished.then(
            () => {
              if (id === generation) send(PresenceMessage.Exited())
            },
            () => undefined
          )
        }

        if (current.present) enter(options.initialOnMount !== false)
        else exit()

        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              const previous = current
              current = next
              options = decode(next.spec) as PresenceOptions
              if (previous.present && !next.present) exit()
              else if (!previous.present && next.present) enter(false)
              else if (next.present && previous.spec !== next.spec && options.animate !== undefined) {
                controls = afterCommit(() => animate(node, options.animate as DOMKeyframesDefinition, lagged(options.transition ?? {}) as never))
              }
            })
          )
        )
        yield* Effect.addFinalizer(() => Effect.sync(() => controls?.stop()))
      })
    )
)

export interface PresenceOptions extends MotionOptions {
  readonly exit?: Target | undefined
  readonly exitTransition?: Transition | undefined
  /**
   * `<AnimatePresence initial={false}>`: an element present on the first
   * render starts at `animate` instead of `initial`.
   */
  readonly initialOnMount?: boolean | undefined
  /**
   * Static inline styles for the element. The part writes \`style\`, so put
   * them here rather than on the builder.
   */
  readonly style?: Readonly<Record<string, string>> | undefined
}

/**
 * A headless presence: renders its element while `present`, and keeps it
 * through the exit animation after `present` turns false, like
 * `<AnimatePresence>` around a `motion` element with `exit`.
 *
 * ```ts
 * Presence(h, {
 *   key: "menu",
 *   props: presence({ present: model.open, initial: { opacity: 0, y: 4 },
 *     animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 4 }, transition: springInteraction }),
 *   view: (p) => p.element(h.div.class("…"))?.children(...)
 * })
 * ```
 *
 * `p.element(builder)` returns `undefined` once the exit has finished, and
 * `p.mounted` says whether the element shows. The `ExitComplete` event is
 * `onExitComplete`.
 */
const PresenceCore = Html.component({
  name: "Presence",
  props: Schema.Struct({ present: Schema.Boolean, spec: Schema.String }),
  model: Schema.Struct({ mounted: Schema.Boolean }),
  message: PresenceMessage,
  events: PresenceEvents
}).make({
  init: ($) => ({ mounted: $.props.present }),
  update: {
    Entered: ($) => ($.model.mounted ? $.model : $.evolve({ mounted: true })),
    Exited: ($) =>
      $.props.present ? $.model : $.evolve({ mounted: false }).emit(PresenceEvents.ExitComplete())
  },
  parts: (p, model) => {
    const options = decode(p.props.spec) as PresenceOptions
    const mounted = p.props.present || model.mounted
    // The first-paint style never changes for an instance, so a re-render
    // never writes `style` over what motion has animated.
    const style = {
      ...(options.style ?? {}),
      ...(options.initialOnMount === false ? targetStyle(options.animate, finalValue) : firstStyle(options))
    }
    const element = p.part((b) =>
      b.attr("style", Object.entries(style).map(([k, v]) => `${k}:${v}`).join(";") || undefined)
        .onMount(PresenceMount({ present: p.props.present, spec: p.props.spec }))
    )
    return {
      mounted,
      present: p.props.present,
      element: View.wrapPart(element, <B>(builder: B): B | undefined => (mounted ? (element as any)(builder) : undefined))
    }
  }
})

/**
 * A component's view cannot switch between nothing and an element: the
 * renderer fails replacing a root it never drew. While the element is gone,
 * the view is an empty text node instead, which draws nothing and keeps the
 * instance's place.
 */
export const Presence: typeof PresenceCore = ((h: any, options: any) =>
  (PresenceCore as any)(h, {
    ...options,
    view: (parts: any) => {
      const content = options.view(parts)
      return content === undefined || content === null || content === "" ? View.text("") : content
    }
  })) as any

/** Props for `Presence`: `presence({ present, initial, animate, exit, transition })`. */
export const presence = (options: PresenceOptions & { readonly present: boolean }) => {
  const { present, ...rest } = options
  return { present, spec: JSON.stringify(rest) }
}
