/**
 * Private helpers for the group-B interaction components (icon-morph,
 * inline-validation, like-burst). Nothing here changes `src/lib/motion.ts`.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"

/** CSS text for an inline `style` attribute, keys in kebab case. */
export const styleText = (...styles: ReadonlyArray<Readonly<Record<string, string>>>): string =>
  Object.entries(Object.assign({}, ...styles) as Record<string, string>)
    .map(([name, value]) => `${name}:${value}`)
    .join(";")

/**
 * A restartable timer for a component's update: a stream mount that reports
 * `{ tick, token }` once, `ms` after the mount's arguments last changed to a
 * new `token`. A new token restarts the wait; `ms < 0` means no timer.
 */
export const Timer = Mount.makeStream(
  "Timer",
  { args: { token: Schema.String, ms: Schema.Number } },
  (_node: unknown, args, changes) =>
    Stream.callback<{ readonly token: string }>((queue) =>
      Effect.gen(function*() {
        let handle: ReturnType<typeof setTimeout> | undefined
        let current = args
        const start = (next: typeof args) => {
          if (handle !== undefined) clearTimeout(handle)
          handle = undefined
          if (next.ms < 0) return
          handle = setTimeout(() => {
            handle = undefined
            Queue.offerUnsafe(queue, { token: next.token })
          }, next.ms)
        }
        start(current)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            if (handle !== undefined) clearTimeout(handle)
          })
        )
        yield* Stream.runForEach(changes, (next) =>
          Effect.sync(() => {
            if (next.token !== current.token || next.ms !== current.ms) start(next)
            current = next
          })
        ).pipe(Effect.forkScoped)
      })
    )
)
