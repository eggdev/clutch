/**
 * Private helpers for the ix-* components (group A): a mount that watches the
 * DOM and sends the component's own messages, and a first-paint style that
 * stays frozen across renders.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"

/**
 * A mount that runs imperative DOM work and reports as it goes. `setup` runs
 * once the element is committed and again for each change of the args (the
 * previous run's cleanup is called first, unless `onChange` is given). Send
 * the component's messages with `send`.
 */
export interface BehaviorContext<Args, Msg> {
  readonly node: HTMLElement
  readonly args: Args
  readonly send: (message: Msg) => void
}

/**
 * A cleanup with an `update` method: with `restart: "update"` the setup runs
 * once, and each change of the args goes to `update` instead of a restart.
 */
export type Cleanup<Args> = (() => void) & { readonly update?: (args: Args) => void }

export const behavior = <const Fields extends Schema.Struct.Fields, Msg = never>(
  name: string,
  fields: Fields,
  setup: (context: BehaviorContext<Schema.Struct<Fields>["Type"], Msg>) => void | (() => void) | Cleanup<Schema.Struct<Fields>["Type"]>,
  options: { readonly restart?: boolean | "update" } = {}
) => {
  const restart = options.restart ?? true
  return Mount.makeStream(
    name,
    { args: fields } as any,
    (node: unknown, args: any, changes: Stream.Stream<any>) =>
      Stream.callback<Msg>((queue) =>
        Effect.gen(function*() {
          if (!(node instanceof HTMLElement)) return
          const send = (message: Msg) => {
            Queue.offerUnsafe(queue, message)
          }
          let cleanup = setup({ node, args, send }) as Cleanup<any> | void
          if (restart === "update") {
            yield* Effect.forkScoped(
              Stream.runForEach(changes, (next) => Effect.sync(() => (cleanup as Cleanup<any> | undefined)?.update?.(next)))
            )
          } else if (restart) {
            yield* Effect.forkScoped(
              Stream.runForEach(changes, (next) =>
                Effect.sync(() => {
                  cleanup?.()
                  cleanup = setup({ node, args: next, send }) as Cleanup<any> | void
                }))
            )
          }
          yield* Effect.addFinalizer(() => Effect.sync(() => cleanup?.()))
        })
      )
  ) as (args: Schema.Struct<Fields>["Type"]) => any
}

const frozen = new Map<string, Record<string, string>>()

/**
 * The first-paint style of one element of one component instance, computed
 * once. Re-rendering with a changed style would write the target over what
 * motion animates from, so the style written to the page never changes.
 */
export const freeze = (id: string, name: string, make: () => Record<string, string>): Record<string, string> => {
  const key = `${id}\u0000${name}`
  let style = frozen.get(key)
  if (style === undefined) {
    style = make()
    frozen.set(key, style)
  }
  return style
}
