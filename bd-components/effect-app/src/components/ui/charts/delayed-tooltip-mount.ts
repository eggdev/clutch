/**
 * `useDelayedTooltipData` as a mount: delays showing and hiding the data of a
 * hover tooltip. Immediate changes apply when the input arrives (React applies
 * them during render); delayed ones come from a timer. The data travels as a
 * JSON string (`"null"` for no data), so the mount's args and its output stay
 * plain values: map the output with `Mount.map(({ tip }) => ...)` to the
 * chart's message.
 */
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import { adjustDelayedTooltip, delayedTooltipTimer } from "./tooltip/use-delayed-tooltip-data"

export interface DelayedTooltipArgs {
  tip: string
  showDelay: number
  hideDelay: number
}

/** What the mount reports: the data to show now (`"null"` hides). */
export interface DelayedTooltipDisplay {
  tip: string
}

export const DelayedTooltipMount = Mount.makeStream(
  "ChartDelayedTooltip",
  { args: { tip: Schema.String, showDelay: Schema.Number, hideDelay: Schema.Number } },
  (_node: Element, args: DelayedTooltipArgs, changes) =>
    Stream.callback<DelayedTooltipDisplay>(
      Effect.fnUntraced(function*(queue) {
        const send = (display: string | null) => Queue.offerUnsafe(queue, { tip: display ?? "null" })
        let state: { display: string | null; previous: string | null } = { display: null, previous: null }
        let timer: ReturnType<typeof setTimeout> | undefined
        const clear = () => {
          if (timer !== undefined) clearTimeout(timer)
          timer = undefined
        }
        const apply = (a: DelayedTooltipArgs) => {
          const data = a.tip === "null" ? null : a.tip
          const next = adjustDelayedTooltip(state, data, a.showDelay, a.hideDelay)
          const displayChanged = next.display !== state.display
          const inputChanged = next.previous !== state.previous
          state = next
          if (displayChanged) send(state.display)
          if (!inputChanged && !displayChanged) return
          clear()
          const pending = delayedTooltipTimer(state, data, a.showDelay, a.hideDelay)
          if (pending) {
            const target = pending.kind === "show" ? data : null
            timer = setTimeout(() => {
              timer = undefined
              state = { ...state, display: target }
              send(target)
            }, pending.ms)
          }
        }
        apply(args)
        yield* Effect.addFinalizer(() => Effect.sync(clear))
        yield* Stream.runForEach(changes, (next: DelayedTooltipArgs) => Effect.sync(() => apply(next)))
      })
    )
)
