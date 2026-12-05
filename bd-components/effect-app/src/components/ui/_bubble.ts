/**
 * Radix's `BubbleInput`: inside a `<form>`, a checkbox, switch or radio is
 * followed by a hidden native input that carries its value to the form and
 * fires the `click` the form listens to when the state changes. Radix renders
 * it only when the control sits inside a form (`button.closest("form")`), so
 * this does the same check, then adds the input after the button.
 */
import { Effect, Schema, Stream } from "effect"
import { Component, Mount } from "effect/ui"

export interface BubbleArgs {
  readonly type: "checkbox" | "radio"
  readonly checked: boolean
  /** Radix checkbox's `"indeterminate"`: the input reads unchecked and `indeterminate`. */
  readonly indeterminate?: boolean | undefined
  readonly value: string
  readonly name?: string | undefined
  readonly required?: boolean | undefined
  readonly disabled?: boolean | undefined
}

export const BubbleSchema = {
  type: Schema.Literals(["checkbox", "radio"]),
  checked: Schema.Boolean,
  indeterminate: Schema.optional(Schema.Boolean),
  value: Schema.String,
  name: Schema.optional(Schema.String),
  required: Schema.optional(Schema.Boolean),
  disabled: Schema.optional(Schema.Boolean)
}

const style =
  "transform:translateX(-100%);position:absolute;pointer-events:none;opacity:0;margin:0;width:25px;height:25px"

/** Adds the bubble input after `node` when it sits in a form. */
export const createBubble = (node: HTMLElement, first: BubbleArgs) => {
  // The bubble input follows the button, whichever part of it hosts the mount.
  const anchor = node.closest("button") ?? node
  if (anchor.closest("form") === null) return undefined
  const input = document.createElement("input")
  input.setAttribute("aria-hidden", "true")
  input.tabIndex = -1
  input.setAttribute("style", style)
  let wasIndeterminate = false
  const sync = (next: BubbleArgs, initial: boolean) => {
    const was = input.checked
    const nowIndeterminate = next.indeterminate === true
    const changedIndeterminate = wasIndeterminate !== nowIndeterminate
    wasIndeterminate = nowIndeterminate
    input.indeterminate = nowIndeterminate
    input.type = next.type
    input.value = next.value
    if (next.name === undefined) input.removeAttribute("name")
    else input.name = next.name
    input.required = next.required === true
    input.disabled = next.disabled === true
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "checked")?.set?.call(input, next.checked)
    if (!initial && (was !== next.checked || changedIndeterminate)) input.dispatchEvent(new Event("click", { bubbles: true }))
  }
  sync(first, true)
  anchor.after(input)
  return { update: (next: BubbleArgs) => sync(next, false), destroy: () => input.remove() }
}

/** The mount for a control that needs only the bubble input. */
export const BubbleInput = Mount.make(
  "BubbleInput",
  { args: BubbleSchema },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      const bubble = node instanceof HTMLElement ? createBubble(node, args) : undefined
      yield* Effect.addFinalizer(() => Effect.sync(() => bubble?.destroy()))
      yield* Stream.runForEach(changes, (next) => Effect.sync(() => bubble?.update(next)))
      return Component.noop
    }).pipe(Effect.scoped)
)
