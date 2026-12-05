import { Effect } from "effect"
import { Component, Mount } from "effect/ui"
import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Label: Radix Label. A `<label>` that, on a double click, does not select text.

const labelClass = "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"

/**
 * Radix's `Label` cancels the text selection that a double click would make,
 * unless the press was already handled.
 */
const NoDoubleClickSelect = Mount.make("LabelNoDoubleClickSelect", { args: {} }, (node: unknown) =>
  Effect.gen(function*() {
    if (!(node instanceof HTMLElement)) return Component.noop
    const onMouseDown = (event: MouseEvent) => {
      if (!event.defaultPrevented && event.detail > 1) event.preventDefault()
    }
    yield* Effect.acquireRelease(
      Effect.sync(() => node.addEventListener("mousedown", onMouseDown)),
      () => Effect.sync(() => node.removeEventListener("mousedown", onMouseDown))
    )
    return yield* Effect.never
  }).pipe(Effect.scoped)
)

export interface LabelOptions {
  readonly className?: string | undefined
  /** `htmlFor`: the id of the control this label names. */
  readonly htmlFor?: string | undefined
}

const Label = <M>(h: Html.H<M>, options: LabelOptions = {}) =>
  h.label
    .attr("class", cn(labelClass, options.className))
    .attr("for", options.htmlFor)
    .onMount(NoDoubleClickSelect({}))

export { Label }
