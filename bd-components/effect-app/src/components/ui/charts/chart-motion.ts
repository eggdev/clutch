/**
 * Motion helpers the charts need beyond `@/lib/motion`.
 *
 * `@/lib/motion` covers enter / exit targets. The charts also spring numeric
 * attributes toward a moving target (the crosshair follows the cursor), tween
 * a value frame by frame (the y-domain), and loop forever (the loading
 * shimmer). `@/lib/motion` encodes its options as JSON, which loses `Infinity`
 * and cannot hold a position spring, so those live here, on vanilla `motion`.
 *
 * Elements these mounts drive must render the same attributes / inline style
 * on every render (an "anchor"), because the renderer rewrites whatever the
 * view emits and would otherwise overwrite the animated value.
 */
import { animate, type AnimationPlaybackControls, springValue } from "motion"
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"
import { reducedMotion } from "@/lib/motion"

/** `attrs` entries as strings, dropping `undefined` / `null` / `false`. */
export const attrsOf = (o: Record<string, string | number | boolean | undefined | null>): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null || v === false) continue
    out[k] = String(v)
  }
  return out
}

/** Inline style string, in the order given, from a record. Skips `undefined`. */
export const styleOf = (o: Record<string, string | number | undefined | null>): Record<string, string> => {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null) continue
    out[k] = String(v)
  }
  return out
}

// -----------------------------------------------------------------------------
// Spring-following numeric attributes / styles
// -----------------------------------------------------------------------------

export interface SpringTrack {
  readonly kind: "attr" | "style"
  readonly name: string
  readonly target: number
  readonly stiffness: number
  readonly damping: number
  readonly mass?: number | undefined
  /** Unit appended for `style` tracks. Default `px`. */
  readonly unit?: string | undefined
  /** Jump (no spring) to the target on this update. */
  readonly jump?: boolean | undefined
}

export interface EnterTrack {
  readonly kind: "attr" | "style"
  readonly name: string
  readonly from: number
  readonly to: number
  readonly stiffness: number
  readonly damping: number
}

export interface SpringSpec {
  readonly tracks: ReadonlyArray<SpringTrack>
  /** Played once when the element mounts, like `initial` -> `animate`. */
  readonly enter?: ReadonlyArray<EnterTrack> | undefined
}

const writeValue = (node: Element, kind: "attr" | "style", name: string, value: number, unit = "px") => {
  if (kind === "attr") node.setAttribute(name, String(value))
  else (node as HTMLElement).style.setProperty(name, `${value}${unit}`)
}

/**
 * `useSpring(target, { stiffness, damping })` for attributes and styles: each
 * track starts at its target (the element renders it already), and a later
 * target springs there. `jump` snaps instead.
 */
const SpringMount = Mount.make(
  "ChartSpring",
  { args: { spec: Schema.String } },
  (node: Element, { spec }, changes) =>
    Effect.gen(function*() {
      const parse = (s: string) => JSON.parse(s) as SpringSpec
      const initial = parse(spec)
      const values = new Map<string, any>()
      const unsubscribers: Array<() => void> = []
      const ensure = (track: SpringTrack): any => {
        const id = `${track.kind}:${track.name}`
        let value: any = values.get(id)
        if (value === undefined) {
          value = springValue(track.target, {
            stiffness: track.stiffness,
            damping: track.damping,
            ...(track.mass === undefined ? {} : { mass: track.mass })
          } as never)
          unsubscribers.push(
            value.on("change", (v: any) => writeValue(node, track.kind, track.name, v, track.unit))
          )
          values.set(id, value)
        }
        return value
      }
      for (const track of initial.tracks) ensure(track)

      const enters: Array<AnimationPlaybackControls> = []
      for (const enter of initial.enter ?? []) {
        writeValue(node, enter.kind, enter.name, enter.from)
        enters.push(
          animate(enter.from, enter.to, {
            type: "spring",
            stiffness: enter.stiffness,
            damping: enter.damping,
            onUpdate: (v: number) => writeValue(node, enter.kind, enter.name, v)
          } as never)
        )
      }

      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          for (const off of unsubscribers) off()
          for (const value of values.values()) value.destroy()
          for (const controls of enters) controls.stop()
        })
      )

      yield* Stream.runForEach(changes, ({ spec: next }) =>
        Effect.sync(() => {
          for (const track of parse(next).tracks) {
            const value = ensure(track)
            if (track.jump === true || reducedMotion()) value.jump(track.target)
            else value.set(track.target)
          }
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

export const springTo = (spec: SpringSpec) => SpringMount({ spec: JSON.stringify(spec) })

// -----------------------------------------------------------------------------
// Frame-by-frame tween
// -----------------------------------------------------------------------------

/** Run `animate(0, 1, ...)` and call `onUpdate` per frame. Returns the controls. */
export const tween = (options: {
  readonly duration: number
  readonly ease?: ReadonlyArray<number> | string | undefined
  readonly repeat?: number | undefined
  readonly repeatDelay?: number | undefined
  readonly from?: number | undefined
  readonly to?: number | undefined
  readonly onUpdate: (progress: number) => void
  readonly onComplete?: (() => void) | undefined
}): AnimationPlaybackControls =>
  animate(options.from ?? 0, options.to ?? 1, {
    duration: options.duration,
    ...(options.ease === undefined ? {} : { ease: (typeof options.ease === "string" ? options.ease : [...options.ease]) as never }),
    ...(options.repeat === undefined ? {} : { repeat: options.repeat }),
    ...(options.repeatDelay === undefined ? {} : { repeatDelay: options.repeatDelay }),
    onUpdate: options.onUpdate,
    ...(options.onComplete === undefined ? {} : { onComplete: options.onComplete })
  } as never)

export { animate, reducedMotion }

/** A spring-followed number (`useSpring`) whose frames go to `write`. */
export interface SpringNumber {
  set(target: number): void
  jump(target: number): void
  get(): number
  destroy(): void
}

export const springNumber = (
  initial: number,
  options: { stiffness: number; damping: number; mass?: number | undefined },
  write: (value: number) => void
): SpringNumber => {
  const value: any = springValue(initial, {
    stiffness: options.stiffness,
    damping: options.damping,
    ...(options.mass === undefined ? {} : { mass: options.mass })
  } as never)
  const off = value.on("change", (v: number) => write(v))
  return {
    set: (target) => value.set(target),
    jump: (target) => value.jump(target),
    get: () => value.get() as number,
    destroy: () => {
      off()
      value.destroy()
    }
  }
}
