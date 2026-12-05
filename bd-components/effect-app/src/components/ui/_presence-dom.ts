/**
 * `<AnimatePresence initial={false}>` around one `motion` element, for a
 * control whose items are drawn by a headless component's view (a radio
 * dot, a toggle indicator).
 *
 * `Presence` from `@/lib/motion` is a child component, and a child declared
 * inside a headless view reports to the view's owner: when only the headless
 * component's own state changes (an uncontrolled group), the child never
 * renders again, so its element neither enters nor leaves. This mount keeps
 * the element's life on the host instead: it appends the element while
 * `present`, springs it in, and removes it after its exit animation.
 */
import { animate, type AnimationPlaybackControls, type DOMKeyframesDefinition } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"

import { lagged, targetStyle, type PresenceOptions } from "@/lib/motion"

const finalValue = (value: unknown): unknown => (Array.isArray(value) ? value[value.length - 1] : value)

const PresenceDomMount = Mount.make(
  "PresenceDom",
  {
    args: {
      present: Schema.Boolean,
      /** `presence({...}).spec`: the JSON of `initial`, `animate`, `exit`, `transition`. */
      spec: Schema.String,
      className: Schema.String,
      tag: Schema.String,
      /** Put the element first in the host, as the original renders it before the other children. */
      prepend: Schema.Boolean,
      /** Extra attributes for the element, as `name=value` pairs. */
      attrs: Schema.Array(Schema.String),
      /** Inner markup, for an element with a fixed child (an SVG path). */
      html: Schema.String
    }
  },
  (node: unknown, first, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      const host: HTMLElement = node
      let options = JSON.parse(first.spec) as PresenceOptions
      let className = first.className
      const tag = first.tag
      let element: HTMLElement | undefined
      let controls: AnimationPlaybackControls | undefined
      let generation = 0

      const create = (): HTMLElement => {
        const created = (tag === "svg" ? document.createElementNS("http://www.w3.org/2000/svg", "svg") : document.createElement(tag)) as HTMLElement
        if (className !== "") created.setAttribute("class", className)
        for (const pair of first.attrs) {
          const at = pair.indexOf("=")
          created.setAttribute(pair.slice(0, at), pair.slice(at + 1))
        }
        if (first.html !== "") created.innerHTML = first.html
        if (first.prepend) host.prepend(created)
        else host.append(created)
        return created
      }
      const enter = (firstPaint: boolean) => {
        generation++
        controls?.stop()
        if (element === undefined) {
          element = create()
          if (firstPaint && options.initialOnMount === false) {
            // `initial={false}`: the first paint is the target.
            for (const [name, value] of Object.entries(targetStyle(options.animate, finalValue))) {
              element.style.setProperty(name, value)
            }
            return
          }
          if (options.initial !== undefined) {
            animate(element, options.initial as DOMKeyframesDefinition, { duration: 0 } as never)
          }
        }
        if (options.animate !== undefined) {
          controls = animate(element, options.animate as DOMKeyframesDefinition, lagged(options.transition ?? {}) as never)
        }
      }
      const leave = () => {
        const id = ++generation
        const target = element
        if (target === undefined) return
        controls?.stop()
        const remove = () => {
          if (id !== generation) return
          target.remove()
          if (element === target) element = undefined
        }
        if (options.exit === undefined) return remove()
        const transition = (options.exit as any).transition ?? options.exitTransition ?? options.transition ?? {}
        controls = animate(target, options.exit as DOMKeyframesDefinition, lagged(transition) as never)
        controls.finished.then(remove, () => undefined)
      }

      if (first.present) enter(true)
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          generation++
          controls?.stop()
          element?.remove()
          element = undefined
        })
      )
      let present = first.present
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          options = JSON.parse(next.spec) as PresenceOptions
          className = next.className
          if (element !== undefined) element.setAttribute("class", className)
          if (next.present && !present) enter(false)
          else if (!next.present && present) leave()
          present = next.present
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

export interface PresenceDomOptions {
  readonly present: boolean
  /** `presence({...}).spec`: `initial`, `animate`, `exit`, `transition`. */
  readonly spec: string
  readonly className: string
  readonly tag?: string | undefined
  readonly prepend?: boolean | undefined
  readonly attrs?: Readonly<Record<string, string>> | undefined
  readonly html?: string | undefined
}

/** The mount: put it on the host element that holds the animated element. */
export const PresenceDom = (options: PresenceDomOptions) =>
  PresenceDomMount({
    present: options.present,
    spec: options.spec,
    className: options.className,
    tag: options.tag ?? "div",
    prepend: options.prepend ?? false,
    attrs: Object.entries(options.attrs ?? {}).map(([name, value]) => `${name}=${value}`),
    html: options.html ?? ""
  })
