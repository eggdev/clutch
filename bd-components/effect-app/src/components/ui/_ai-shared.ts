/**
 * Private helpers for the AI-interface components (agent-chat,
 * ai-agent-input, approval-card, context-cards, cursor, ...): a mount that
 * watches the DOM and sends the component's own messages, and the keyframes
 * the originals ship in an inline `<style>`.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import type { Html } from "effect/ui/html"

/**
 * A mount that runs imperative DOM work and reports as it goes. `setup` runs
 * once the element is committed and again for each change of the args (the
 * previous run's cleanup is called first), or, with `restart: "update"`, runs
 * once and hands each change of the args to the cleanup's `update` method.
 * Send the component's messages with `send`.
 */
export interface BehaviorContext<Args, Msg> {
  readonly node: HTMLElement
  readonly args: Args
  readonly send: (message: Msg) => void
}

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

/**
 * The originals put `bui-*` keyframes in an inline `<style>` next to the
 * component. Effect UI has no `<style>` element in a view, so the keyframes
 * go in `<head>` once, as the module loads. The rules are the same.
 */
const installed = new Set<string>()
export const installCss = (id: string, css: string) => {
  if (typeof document === "undefined" || installed.has(id) || document.getElementById(id) !== null) return
  installed.add(id)
  const style = document.createElement("style")
  style.id = id
  style.textContent = css
  document.head.append(style)
}

export const FADE_UP = "@keyframes bui-fade-up { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }"
export const FADE_IN = "@keyframes bui-fade-in { from { opacity: 0; } to { opacity: 1; } }"
export const POP_IN = "@keyframes bui-pop-in { from { opacity: 0; transform: scale(0.85); } to { opacity: 1; transform: scale(1); } }"
export const SHIMMER_TEXT = "@keyframes bui-shimmer-text { to { background-position: -200% 0; } }"

type SvgBuilder = Html.H<any>

/** `<svg viewBox="0 0 24 24" ...>` with plain attributes, children given as builders. */
export const rawSvg = (h: SvgBuilder, attrs: Readonly<Record<string, string>>, ...children: ReadonlyArray<any>) =>
  (h.svg as any).attrs(attrs).children(...children)

export const shape = (h: SvgBuilder, tag: string, attrs: Readonly<Record<string, string>>, ...children: ReadonlyArray<any>) =>
  (h as any)[tag].attrs(attrs).children(...children)
