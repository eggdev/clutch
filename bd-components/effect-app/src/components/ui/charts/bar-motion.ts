/**
 * Private helper for the bar family: the `motion.rect` / `motion.text`
 * enter animation, on vanilla `motion`.
 *
 * `motion/react` renders an SVG `<motion.rect initial animate transition>`
 * with the geometry as attributes (`x`, `y`, `width`, `height`, `opacity`)
 * and animates those. `BarMotion` does the same from a mount: the element
 * renders its first-paint attributes (`from`), the mount writes the animated
 * ones, and a later change of `to` retargets from the value on screen (what
 * `motion` does when the `animate` prop changes), with the transition's delay
 * again.
 *
 * Keys: any SVG attribute holding a number, plus `blur` (rem) which writes the
 * `filter` style as `blur(<n>rem)`, `ty` (px) which writes the `transform` attribute as
 * `translate(0 <n>)` (motion's `y` on a `<g>`), and `sy` which writes the
 * `transform` style as `scaleY(<n>)`.
 */
import { animate, type AnimationPlaybackControls } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import type { Transition } from "@/lib/motion"
import { DEFAULT_CHART_ENTER_TRANSITION } from "./animation"
import { transitionWithDelay } from "./motion-utils"

export type BarMotionValues = Readonly<Record<string, number>>

export interface BarMotionSpec {
  readonly from: BarMotionValues
  readonly to: BarMotionValues
  readonly transition: Record<string, unknown>
  /** Per-key transitions that replace `transition` for that key (motion's `transition: { opacity: {...} }`). */
  readonly keyTransitions?: Record<string, Record<string, unknown>>
}

const write = (node: Element, key: string, value: number) => {
  if (key === "blur") (node as SVGElement).style.filter = `blur(${value}rem)`
  else if (key === "sy") (node as SVGElement).style.transform = `scaleY(${value})`
  else if (key === "ty") node.setAttribute("transform", `translate(0 ${value})`)
  else node.setAttribute(key, String(value))
}

const BarMotionMount = Mount.make(
  "BarMotion",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof Element)) return Component.noop
      let current = JSON.parse(spec) as BarMotionSpec
      const values: Record<string, number> = { ...current.from }
      let controls: AnimationPlaybackControls[] = []
      const run = (to: BarMotionValues, spec: BarMotionSpec) => {
        for (const c of controls) c.stop()
        controls = []
        const from: Record<string, number> = { ...values }
        const keys = Object.keys(to).filter((key) => from[key] !== to[key])
        if (keys.length === 0) return
        // One animation per distinct transition: the default one and each key's own.
        const groups = new Map<string, { transition: Record<string, unknown>; keys: string[] }>()
        for (const key of keys) {
          const own = spec.keyTransitions?.[key]
          const id = own === undefined ? "" : JSON.stringify(own)
          const group = groups.get(id) ?? { transition: own ?? spec.transition, keys: [] }
          group.keys.push(key)
          groups.set(id, group)
        }
        for (const group of groups.values()) {
          controls.push(
            animate(0, 1, {
              ...group.transition,
              onUpdate: (progress: number) => {
                for (const key of group.keys) {
                  const start = from[key] ?? 0
                  const value = start + ((to[key] ?? 0) - start) * progress
                  values[key] = value
                  write(node, key, value)
                }
              },
              onComplete: () => {
                for (const key of group.keys) {
                  values[key] = to[key] ?? 0
                  write(node, key, to[key] ?? 0)
                }
              }
            } as never)
          )
        }
      }
      for (const [key, value] of Object.entries(values)) write(node, key, value)
      run(current.to, current)

      yield* Effect.addFinalizer(() => Effect.sync(() => controls.forEach((c) => c.stop())))
      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          const previous = current
          current = JSON.parse(next) as BarMotionSpec
          if (JSON.stringify(previous.to) !== JSON.stringify(current.to)) run(current.to, current)
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

/**
 * The mount for an element that enters from `from` to `to` over the enter
 * transition, delayed by `delaySeconds`. Render the element with `from` as its
 * attributes (`barMotionAttrs(from)`).
 */
export const barMotion = (options: {
  readonly from: BarMotionValues
  readonly to: BarMotionValues
  readonly enterTransition: Transition | undefined
  readonly delaySeconds: number
  readonly keyTransitions?: Record<string, Record<string, unknown>>
}) =>
  BarMotionMount({
    spec: JSON.stringify({
      from: options.from,
      to: options.to,
      transition: transitionWithDelay(options.enterTransition, options.delaySeconds, DEFAULT_CHART_ENTER_TRANSITION),
      ...(options.keyTransitions === undefined ? {} : { keyTransitions: options.keyTransitions })
    } satisfies BarMotionSpec)
  })

/** First-paint attributes for `from` (`blur` is a style, so it is left out). */
export const barMotionAttrs = (from: BarMotionValues): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(from)) {
    if (key === "ty") out.transform = `translate(0 ${value})`
    else if (key !== "blur" && key !== "sy") out[key] = String(value)
  }
  return out
}

/** First-paint inline style for a `blur` entry, or `undefined`. */
export const barMotionStyle = (from: BarMotionValues): Record<string, string> => ({
  ...(from.blur === undefined ? {} : { filter: `blur(${from.blur}rem)` }),
  ...(from.sy === undefined ? {} : { transform: `scaleY(${from.sy})` })
})

const firstFrom = new Map<string, BarMotionValues>()

/**
 * The `from` values of an element on its first render. A later render of the
 * same element (same `id`) gets the first values back, so the vdom diff never
 * rewrites attributes the mount is animating (the anchor rule). Pass an `id`
 * that already carries the reveal epoch.
 */
export const stableFrom = (id: string, from: BarMotionValues): BarMotionValues => {
  const known = firstFrom.get(id)
  if (known !== undefined) return known
  firstFrom.set(id, from)
  return from
}
