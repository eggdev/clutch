/**
 * Private motion helpers for the ix-onboarding-stepper, ix-wizard-steps,
 * ix-task-steps, ix-progress-bar, ix-reading-progress and ix-pagination
 * ports. `src/lib/motion.ts` is the shared layer; this file holds what those
 * components need beyond it.
 */
import { animate, type AnimationPlaybackControls, type DOMKeyframesDefinition } from "motion"
import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"

import { lagged, type Transition } from "@/lib/motion"

// -----------------------------------------------------------------------------
// layout="size"
// -----------------------------------------------------------------------------

/**
 * `<motion.span layout="size" transition>`: when the args change, the
 * element animates from its previous size to its new one, anchored at its
 * (new) top-left corner, as motion's projection does for `layout="size"`:
 * position changes apply at once, only the size animates.
 *
 * `key` is anything that changes when the layout may have changed.
 */
const LayoutSizeMount = Mount.make(
  "LayoutSize",
  { args: { key: Schema.String, transition: Schema.String } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let transition = JSON.parse(args.transition) as Transition
      let last = layoutSize(node)
      let controls: AnimationPlaybackControls | undefined
      let flying = false
      node.style.transformOrigin = "0% 0%"

      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          transition = JSON.parse(next.transition) as Transition
          // The size on screen now, including a scale in flight.
          const visible = node.getBoundingClientRect()
          const from = flying ? { width: visible.width, height: visible.height } : last
          controls?.stop()
          node.style.transform = "none"
          const to = layoutSize(node)
          last = to
          if (to.width === 0 || to.height === 0) return
          const scaleX = from.width / to.width
          const scaleY = from.height / to.height
          if (Math.abs(scaleX - 1) < 0.001 && Math.abs(scaleY - 1) < 0.001) {
            flying = false
            return
          }
          flying = true
          const keyframes: Record<string, [number, number]> = {}
          if (Math.abs(scaleX - 1) >= 0.001) keyframes.scaleX = [scaleX, 1]
          if (Math.abs(scaleY - 1) >= 0.001) keyframes.scaleY = [scaleY, 1]
          const mine = (controls = animate(node, keyframes as DOMKeyframesDefinition, transition as never))
          mine.finished.then(
            () => {
              if (controls === mine) flying = false
            },
            () => undefined
          )
        })
      )
      controls?.stop()
      return Component.noop
    }).pipe(Effect.scoped)
)

const layoutSize = (node: HTMLElement) => {
  const saved = node.style.transform
  node.style.transform = "none"
  const rect = node.getBoundingClientRect()
  node.style.transform = saved
  return { width: rect.width, height: rect.height }
}

export const layoutSizeMount = (key: string, transition: Transition) =>
  LayoutSizeMount({ key, transition: JSON.stringify(transition) })

// -----------------------------------------------------------------------------
// Presence for one element
// -----------------------------------------------------------------------------

/**
 * What `presenceMount` reports: the element's enter has started, or its exit
 * animation has finished (the owner then stops rendering it).
 */
export type PresenceReport = { readonly _tag: "Entered" } | { readonly _tag: "Exited" }

export interface PresenceSpec {
  readonly initial?: Record<string, unknown> | undefined
  readonly animate?: Record<string, unknown> | undefined
  readonly exit?: Record<string, unknown> | undefined
  readonly transition?: Transition | undefined
  readonly exitTransition?: Transition | undefined
  /** `<AnimatePresence initial={false}>`: an element present on the first render skips `initial`. */
  readonly skipInitial?: boolean | undefined
  /** Focus the element as it enters (`preventScroll`). */
  readonly focus?: boolean | undefined
}

const PresenceElementMount = Mount.makeStream(
  "PresenceElement",
  { args: { present: Schema.Boolean, spec: Schema.String } },
  (node: unknown, args, changes) =>
    Stream.callback<PresenceReport>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof Element)) return
        const send = (report: PresenceReport) => {
          Queue.offerUnsafe(queue, report)
        }
        let present = args.present
        let spec = JSON.parse(args.spec) as PresenceSpec
        let controls: AnimationPlaybackControls | undefined
        let generation = 0

        const enter = (withInitial: boolean) => {
          generation++
          const initial = withInitial ? spec.initial : undefined
          if (initial !== undefined) {
            animate(node, initial as DOMKeyframesDefinition, { duration: 0 } as never).complete()
          }
          if (spec.animate !== undefined) {
            // Explicit `[from, to]` keyframes: motion reads the `from` of a
            // transform shorthand (`x`) from the element, which the duration-0
            // initial write has not reached yet.
            const keyframes = Object.fromEntries(
              Object.entries(spec.animate).map(([key, to]) => {
                const from = initial?.[key]
                return [key, from === undefined ? to : [from, to]]
              })
            )
            controls = animate(node, keyframes as DOMKeyframesDefinition, lagged(spec.transition ?? {}) as never)
          }
        }
        const exit = () => {
          const id = ++generation
          controls?.stop()
          if (spec.exit === undefined) {
            send({ _tag: "Exited" })
            return
          }
          const exiting = animate(
            node,
            spec.exit as DOMKeyframesDefinition,
            lagged(spec.exitTransition ?? spec.transition ?? {}) as never
          )
          controls = exiting
          exiting.finished.then(
            () => {
              if (id === generation) send({ _tag: "Exited" })
            },
            () => undefined
          )
        }

        send({ _tag: "Entered" })
        if (spec.focus === true && node instanceof HTMLElement) node.focus({ preventScroll: true })
        if (present) enter(spec.skipInitial !== true)
        else exit()

        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              const was = present
              present = next.present
              spec = JSON.parse(next.spec) as PresenceSpec
              if (was && !present) exit()
              else if (!was && present) enter(false)
            })
          )
        )
        yield* Effect.addFinalizer(() => Effect.sync(() => controls?.stop()))
      })
    )
)

/**
 * `<AnimatePresence>` around one `motion` element, for an owner that keeps
 * the element rendered while it exits: `present` false starts the `exit`
 * animation, and the mount reports `Exited` when it ends. Map the reports
 * with `Mount.map`. The element's first paint is the mount's, so no inline
 * style is needed.
 */
export const presenceMount = (present: boolean, spec: PresenceSpec) =>
  PresenceElementMount({ present, spec: JSON.stringify(spec) })

// -----------------------------------------------------------------------------
// Focus
// -----------------------------------------------------------------------------

/** Focuses the element as it mounts, when `focus` is set (`preventScroll`). */
export const FocusOnMount = Mount.make(
  "FocusOnMount",
  { args: { focus: Schema.Boolean } },
  (node: unknown, args) =>
    Effect.gen(function*() {
      if (node instanceof HTMLElement && args.focus) node.focus({ preventScroll: true })
      return Component.noop
    })
)

/**
 * On a list: each time `seq` changes, focuses the button inside its
 * `index`th child. Runs after the render that moved the current step, so the
 * button for it exists.
 */
export const FocusListItem = Mount.make(
  "FocusListItem",
  { args: { seq: Schema.Number, index: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let seq = args.seq
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seq) return
          seq = next.seq
          node.children[next.index]?.querySelector<HTMLButtonElement>("button")?.focus()
        })
      )
      return Component.noop
    })
)
