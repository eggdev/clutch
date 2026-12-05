import { Effect, Queue, Schema, Stream } from "effect"
import { Mount } from "effect/ui"
import type { AnyH } from "./chart-context"

export interface ElementSize {
  width: number
  height: number
}

/**
 * Layout size of `element`, unaffected by CSS transforms. Fractional like
 * `ResizeObserver`'s `contentRect`, so the observer's first notification
 * matches and doesn't trigger a second render.
 */
function readElementSize(element: HTMLElement): ElementSize {
  const style = getComputedStyle(element)
  const width = Number.parseFloat(style.width)
  const height = Number.parseFloat(style.height)
  return {
    width: Number.isFinite(width) ? width : element.clientWidth,
    height: Number.isFinite(height) ? height : element.clientHeight
  }
}

/**
 * Tracks an element's size (`useElementSize`). The first measurement is sent
 * as the mount starts; later changes come from a `ResizeObserver`;
 * `debounceTime` coalesces bursts after an immediate leading update, like
 * visx `useParentSize`.
 */
export const ElementSizeMount = Mount.makeStream(
  "ChartElementSize",
  { args: { debounceTime: Schema.Number } },
  (node: HTMLElement, { debounceTime }) =>
    Stream.callback<ElementSize>(
      Effect.fnUntraced(function*(queue) {
        let last: ElementSize | undefined
        const apply = () => {
          const next = readElementSize(node)
          if (last !== undefined && last.width === next.width && last.height === next.height) return
          last = next
          Queue.offerUnsafe(queue, next)
        }
        apply()
        if (typeof ResizeObserver === "undefined") return
        let timeout: ReturnType<typeof setTimeout> | null = null
        let trailing = false
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            const observer = new ResizeObserver(() => {
              if (debounceTime <= 0) {
                apply()
                return
              }
              if (timeout !== null) {
                trailing = true
                return
              }
              apply()
              const flush = () => {
                if (trailing) {
                  trailing = false
                  apply()
                  timeout = setTimeout(flush, debounceTime)
                  return
                }
                timeout = null
              }
              timeout = setTimeout(flush, debounceTime)
            })
            observer.observe(node)
            return observer
          }),
          (observer) =>
            Effect.sync(() => {
              observer.disconnect()
              if (timeout !== null) clearTimeout(timeout)
            })
        )
      })
    )
)

/**
 * Drop-in for visx `<ParentSize>` without its `overflow: hidden` measuring
 * layer, so tooltips, markers, and strokes at the chart edge aren't clipped.
 * `onSize` maps a measured size to the chart's `Resized` message.
 */
export const parentSize = (
  h: AnyH,
  options: {
    readonly debounceTime?: number
    readonly onSize: (size: ElementSize) => unknown
    readonly children: unknown
  }
) =>
  h.div.style({ position: "relative", width: "100%", height: "100%" }).children(
    h.div
      .style({ position: "absolute", inset: "0" })
      .onMount(ElementSizeMount({ debounceTime: options.debounceTime ?? 300 }).pipe(Mount.map(options.onSize as any)))
      .children(options.children as any)
  )
