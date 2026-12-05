/**
 * A mount that runs imperative DOM work and reports as it goes, for the menu
 * family (mega-menu, navigation-menu, cmdk). `setup` runs once the element
 * is committed; with `restart: true` (the default) it runs again for each
 * change of the args, after the previous run's cleanup. With
 * `restart: "update"` the cleanup's `update` gets the new args instead.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"

export interface BehaviorContext<Args, Msg> {
  readonly node: HTMLElement
  readonly args: Args
  readonly send: (message: Msg) => void
}

export type Cleanup<Args> = (() => void) & { readonly update?: (args: Args) => void }

export const behavior = <const Fields extends Schema.Struct.Fields, Msg = any>(
  name: string,
  fields: Fields,
  setup: (
    context: BehaviorContext<Schema.Struct<Fields>["Type"], Msg>
  ) => void | (() => void) | Cleanup<Schema.Struct<Fields>["Type"]>,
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
          // A mount runs before the renderer puts the element in the page.
          for (let i = 0; i < 20 && !node.isConnected; i++) yield* Effect.yieldNow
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

/**
 * An inline `style` attribute from fixed CSS text and a first paint (what
 * `firstStyle` of `@/lib/motion` returns). A builder's `.style(...)` replaces
 * the whole attribute, so the two have to be joined first.
 */
export const cssText = (base: string, first: Readonly<Record<string, string>> = {}): string =>
  [base.trim().replace(/;$/, ""), ...Object.entries(first).map(([name, value]) => `${name}: ${value}`)]
    .filter((part) => part !== "")
    .join("; ") + ";"
