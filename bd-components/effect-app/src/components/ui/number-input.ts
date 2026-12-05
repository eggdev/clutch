import { Effect } from "effect"
import { Component, Mount } from "effect/ui"
import type { Html } from "effect/ui/html"

import { RollingNumber } from "@/components/blocks/_roll"
import { withAttrs } from "@/components/ui/_input-internal"
import { Button } from "@/components/ui/button"
import { Icon, Minus, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Number Input: input with decrement and increment buttons. The value is the
// caller's: `onChange` reports the new number from a button or a typed edit,
// and the caller stores it.
//
// `variant: "pill"` is the rounded stepper of the seat and form blocks: no
// dividers, the number rolls digit by digit when it changes, and the number is
// a typeable spin button (digits to type, Up and Down arrows to step). The
// pill clamps to `min` and `max` itself. `attrs` land on the spin button, so
// `attrs.id` is what a `<label for>` reaches.

export interface NumberInputOptions<M> {
  readonly value?: number | undefined
  readonly min?: number | undefined
  readonly max?: number | undefined
  readonly step?: number | undefined
  readonly disabled?: boolean | undefined
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  readonly className?: string | undefined
  /** `default` is the boxed field; `pill` is the rounded stepper with rolling digits. */
  readonly variant?: "default" | "pill" | undefined
  /** Pill only: accessible names of the two buttons, such as "Fewer rooms". */
  readonly decrementLabel?: string | undefined
  readonly incrementLabel?: string | undefined
  readonly onChange?: ((value: number) => M | undefined) | undefined
}

const clampTo = (n: number, min: number | undefined, max: number | undefined) =>
  Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n))

/**
 * The pill's number is typed into a text input that shows nothing (the rolling
 * digits show the value). On focus the input takes the current value and
 * selects it, so a typed number replaces it, even after an earlier edit left
 * text the model never saw (a clamped or too-small number).
 */
const PillFocus = Mount.make("NumberInputPillFocus", { args: {} }, (node: unknown) =>
  Effect.gen(function*() {
    if (!(node instanceof HTMLInputElement)) return Component.noop
    const onFocus = () => {
      node.value = node.getAttribute("aria-valuenow") ?? node.value
      node.select()
    }
    yield* Effect.acquireRelease(
      Effect.sync(() => node.addEventListener("focus", onFocus)),
      () => Effect.sync(() => node.removeEventListener("focus", onFocus))
    )
    return yield* Effect.never
  }).pipe(Effect.scoped)
)

const PillNumberInput = <M>(h: Html.H<M>, options: NumberInputOptions<M>) => {
  const { value = 0, min, max, step = 1, disabled = false, attrs, className, onChange } = options
  const set = (n: number) => onChange?.(clampTo(n, min, max))
  const key = attrs?.id ?? "number"
  const stepButton = (direction: "minus" | "plus") => {
    const minus = direction === "minus"
    const blocked = disabled || (minus ? min !== undefined && value <= min : max !== undefined && value >= max)
    return Button(h, { variant: "ghost", size: "icon", className: "size-9 shrink-0 rounded-full" })
      .key(direction)
      .attr("aria-label", (minus ? options.decrementLabel : options.incrementLabel) ?? (minus ? "Decrease" : "Increase"))
      .attr("disabled", blocked ? "" : undefined)
      .on("click", () => set(value + (minus ? -step : step)))
      .children(Icon(h, minus ? Minus : Plus, { className: "size-4" }))
  }

  const input = h.input
    .key("input")
    .attrs({
      type: "text",
      inputmode: "numeric",
      role: "spinbutton",
      "aria-valuenow": String(value),
      "aria-valuemin": min === undefined ? undefined : String(min),
      "aria-valuemax": max === undefined ? undefined : String(max)
    })
    .attr("disabled", disabled ? "" : undefined)
    .class(
      "absolute inset-0 size-full bg-transparent text-center text-transparent caret-foreground outline-none focus-visible:rounded-full focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed"
    )
    .value(String(value))
    .onMount(PillFocus({}))
    // Typing "20" passes through "2": a number under `min` waits for the next
    // digit (and is dropped if none comes), a number over `max` clamps at once.
    .on("input", ({ value: raw }) => {
      const n = parseInt(raw.replace(/\D/g, ""), 10)
      return Number.isNaN(n) || (min !== undefined && n < min) ? undefined : set(n)
    })
    .on("keydown", ({ key: pressed }) => (pressed === "ArrowUp" ? set(value + step) : pressed === "ArrowDown" ? set(value - step) : undefined), {
      preventDefault: true
    })

  return h.div
    .attr(
      "class",
      cn(
        "flex h-11 w-40 items-center justify-between rounded-full border border-border bg-background px-1 text-sm",
        disabled && "opacity-70 cursor-not-allowed",
        className
      )
    )
    .children(
      stepButton("minus"),
      h.span
        .class("relative inline-flex h-full min-w-10 items-center justify-center")
        .children(
          h.span.attr("aria-hidden", "true").class("pointer-events-none").children(RollingNumber(h, { key: `${key}-roll`, text: String(value) })),
          withAttrs(input, attrs)
        ),
      stepButton("plus")
    )
}

const NumberInput = <M>(h: Html.H<M>, options: NumberInputOptions<M> = {}) => {
  const { value = 0, min, max, step = 1, disabled = false, attrs, className, onChange } = options
  if (options.variant === "pill") return PillNumberInput(h, options)
  const decrementDisabled = disabled || (min !== undefined && value <= min)
  const incrementDisabled = disabled || (max !== undefined && value >= max)

  const decrement = () => {
    const next = value - step
    return min === undefined || next >= min ? onChange?.(next) : undefined
  }
  const increment = () => {
    const next = value + step
    return max === undefined || next <= max ? onChange?.(next) : undefined
  }

  const input = h.input
    .attr("type", "number")
    .attr(
      "class",
      "flex-1 bg-transparent px-2 text-center text-sm text-foreground focus:outline-none disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
    )
    .value(String(value))
    .attr("disabled", disabled ? "" : undefined)
    .attr("min", min === undefined ? undefined : String(min))
    .attr("max", max === undefined ? undefined : String(max))
    .attr("step", String(step))
    .on("input", ({ value: raw }) => {
      const parsed = parseFloat(raw)
      return Number.isNaN(parsed) ? undefined : onChange?.(parsed)
    })

  return h.div
    .attr(
      "class",
      cn(
        "flex h-10 w-full overflow-hidden rounded-[0.625rem] border border-border bg-background",
        "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
        "transition duration-base focus-within:border-foreground focus-within:shadow-[0_0_0_0.1875rem_oklch(0_0_0/0.06)]",
        disabled && "opacity-70 cursor-not-allowed",
        className
      )
    )
    .children(
      h.button
        .attr("type", "button")
        .attr("disabled", decrementDisabled ? "" : undefined)
        .attr(
          "class",
          "flex h-full w-10 shrink-0 items-center justify-center border-r border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"
        )
        .on("click", decrement)
        .children(Icon(h, Minus, { className: "h-3.5 w-3.5" })),
      withAttrs(input, attrs),
      h.button
        .attr("type", "button")
        .attr("disabled", incrementDisabled ? "" : undefined)
        .attr(
          "class",
          "flex h-full w-10 shrink-0 items-center justify-center border-l border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:opacity-40"
        )
        .on("click", increment)
        .children(Icon(h, Plus, { className: "h-3.5 w-3.5" }))
    )
}

export { NumberInput }
