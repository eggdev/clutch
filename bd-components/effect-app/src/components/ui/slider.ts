import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// -----------------------------------------------------------------------------
// Radix Slider's value arithmetic
// -----------------------------------------------------------------------------

const PAGE_KEYS = ["PageUp", "PageDown"]
const ARROW_KEYS = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]
const BACK_KEYS = {
  "from-left": ["Home", "PageDown", "ArrowDown", "ArrowLeft"],
  "from-right": ["Home", "PageDown", "ArrowDown", "ArrowRight"],
  "from-bottom": ["Home", "PageDown", "ArrowDown", "ArrowLeft"],
  "from-top": ["Home", "PageDown", "ArrowUp", "ArrowLeft"]
} as const

const clamp = (value: number, [min, max]: readonly [number, number]) => Math.min(max, Math.max(min, value))

const linearScale = (input: readonly [number, number], output: readonly [number, number]) => (value: number) => {
  if (input[0] === input[1] || output[0] === output[1]) return output[0]
  const ratio = (output[1] - output[0]) / (input[1] - input[0])
  return output[0] + ratio * (value - input[0])
}

const getDecimalCount = (value: number) => {
  if (!Number.isFinite(value)) return 0
  const str = value.toString()
  if (str.includes("e")) {
    const [coefficient, exponent] = str.split("e")
    const decimalPart = coefficient!.split(".")[1] || ""
    return Math.max(0, decimalPart.length - Number(exponent))
  }
  const decimalPart = str.split(".")[1]
  return decimalPart ? decimalPart.length : 0
}

const roundValue = (value: number, decimalCount: number) => {
  const rounder = Math.pow(10, decimalCount)
  return Math.round(value * rounder) / rounder
}

const convertValueToPercentage = (value: number, min: number, max: number) => {
  const maxSteps = max - min
  const percentPerStep = 100 / maxSteps
  return clamp(percentPerStep * (value - min), [0, 100])
}

const getThumbInBoundsOffset = (width: number, left: number, direction: number) => {
  const halfWidth = width / 2
  const offset = linearScale([0, 50], [0, halfWidth])
  return (halfWidth - offset(left) * direction) * direction
}

const getLabel = (index: number, totalValues: number) =>
  totalValues > 2 ? `Value ${index + 1} of ${totalValues}` : totalValues === 2 ? ["Minimum", "Maximum"][index] : undefined

const resolveName = (name: string | undefined, count: number) =>
  name === undefined ? undefined : name + (count > 1 ? "[]" : "")

const getNextSortedValues = (prevValues: ReadonlyArray<number>, nextValue: number, atIndex: number) => {
  const nextValues = [...prevValues]
  nextValues[atIndex] = nextValue
  return nextValues.sort((a, b) => a - b)
}

const getClosestValueIndex = (values: ReadonlyArray<number>, nextValue: number) => {
  if (values.length === 1) return 0
  const distances = values.map((value) => Math.abs(value - nextValue))
  return distances.indexOf(Math.min(...distances))
}

const hasMinStepsBetweenValues = (values: ReadonlyArray<number>, minStepsBetweenValues: number) => {
  if (minStepsBetweenValues > 0) {
    const steps = values.slice(0, -1).map((value, index) => values[index + 1]! - value)
    return Math.min(...steps) >= minStepsBetweenValues
  }
  return true
}

const getNextStepValue = (
  value: number,
  { min, step, direction, multiplier }: { min: number; step: number; direction: number; multiplier: number }
) => {
  const decimalCount = getDecimalCount(step)
  const stepsFromMin = (value - min) / step
  const nearestSteps = Math.round(stepsFromMin)
  const isAligned = roundValue(nearestSteps * step + min, decimalCount) === roundValue(value, decimalCount)
  const nextSteps = isAligned
    ? nearestSteps + multiplier * direction
    : direction > 0
    ? Math.ceil(stepsFromMin)
    : Math.floor(stepsFromMin)
  return roundValue(nextSteps * step + min, decimalCount)
}

// -----------------------------------------------------------------------------
// The control mount: pointer, keyboard and thumb size
// -----------------------------------------------------------------------------

const SliderMessage = UiSchema.TaggedEnum({
  ChangedValues: { values: Schema.Array(Schema.Number), commit: Schema.Boolean },
  CommittedValues: { values: Schema.Array(Schema.Number) },
  MeasuredThumb: { size: Schema.Number },
  /** Whether the root sits in a form (or has a `form` id): Radix then adds a hidden input per thumb. */
  FoundForm: { inForm: Schema.Boolean }
})

const SliderEvents = UiSchema.TaggedEnum({
  Changed: { values: Schema.Array(Schema.Number) },
  Committed: { values: Schema.Array(Schema.Number) }
})

/**
 * Radix's `SliderImpl`, `Slider` and `SliderThumb`, driven from the root
 * span: Home, End, Page and arrow keys, pointer capture on the span or its
 * thumb, the value from the pointer's place, the thumb that takes focus after
 * a change (with `focusVisible` only after a key), and the thumb's measured
 * width.
 */
const SliderControl = Mount.makeStream(
  "SliderControl",
  {
    args: {
      values: Schema.Array(Schema.Number),
      min: Schema.Number,
      max: Schema.Number,
      step: Schema.Number,
      minStepsBetweenThumbs: Schema.Number,
      disabled: Schema.Boolean,
      orientation: Schema.Literals(["horizontal", "vertical"]),
      inverted: Schema.Boolean,
      preserveThumbOrder: Schema.Boolean,
      dir: Schema.Literals(["ltr", "rtl"]),
      form: Schema.optional(Schema.String)
    }
  },
  (node: unknown, first, changes) =>
    Stream.callback<typeof SliderMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const root: HTMLElement = node
        let args = first
        let valueIndexToChange = 0
        let keyboard = false
        let valuesBeforeSlideStart: ReadonlyArray<number> = args.values
        let rect: DOMRect | undefined
        const send = (message: typeof SliderMessage.Type) => Queue.offerUnsafe(queue, message)
        const thumbs = () => [...root.querySelectorAll<HTMLElement>("[role=slider]")]

        // -- the controllable state's onChange: focus the thumb that changed
        const updateValues = (value: number, atIndex: number, commit: boolean) => {
          const { min, max, step, minStepsBetweenThumbs, values, preserveThumbOrder } = args
          const decimalCount = getDecimalCount(step)
          const snapToStep = roundValue(Math.round((value - min) / step) * step + min, decimalCount)
          const nextValue = clamp(snapToStep, [min, max])
          const minStepsDistance = minStepsBetweenThumbs * step
          const constrainedValue = preserveThumbOrder
            ? clamp(nextValue, [
              values[atIndex - 1] === undefined ? min : values[atIndex - 1]! + minStepsDistance,
              values[atIndex + 1] === undefined ? max : values[atIndex + 1]! - minStepsDistance
            ])
            : nextValue
          const nextValues = getNextSortedValues(values, constrainedValue, atIndex)
          if (!hasMinStepsBetweenValues(nextValues, minStepsDistance)) return
          valueIndexToChange = preserveThumbOrder ? atIndex : nextValues.indexOf(constrainedValue)
          if (String(nextValues) === String(values)) return
          thumbs()[valueIndexToChange]?.focus({ preventScroll: true, focusVisible: keyboard } as FocusOptions)
          keyboard = false
          send(SliderMessage.ChangedValues({ values: nextValues, commit }))
          // The new args reach this mount only after the message is handled and the view renders;
          // React renders between two events, so the next key or pointer move sees the new values.
          // Take them now. The next args (the model's, or the parent's for a controlled slider)
          // replace this copy.
          args = { ...args, values: nextValues }
        }

        const horizontal = () => args.orientation === "horizontal"
        // `isSlidingFromLeft`: left to right unless the direction is RTL xor the slider is inverted.
        const slidingFromLeft = () => (args.dir === "ltr") !== args.inverted
        const getValueFromPointer = (event: PointerEvent) => {
          const box = rect ?? root.getBoundingClientRect()
          rect = box
          const { min, max, inverted } = args
          if (horizontal()) {
            const fromLeft = slidingFromLeft()
            return linearScale([0, box.width], fromLeft ? [min, max] : [max, min])(event.clientX - box.left)
          }
          const fromBottom = !inverted
          return linearScale([0, box.height], fromBottom ? [max, min] : [min, max])(event.clientY - box.top)
        }

        const onKeyDown = (event: KeyboardEvent) => {
          if (args.disabled) {
            if (event.key === "Home" || event.key === "End" || PAGE_KEYS.concat(ARROW_KEYS).includes(event.key)) {
              event.preventDefault()
            }
            return
          }
          if (event.key === "Home") {
            keyboard = true
            updateValues(args.min, 0, true)
            event.preventDefault()
          } else if (event.key === "End") {
            keyboard = true
            updateValues(args.max, args.values.length - 1, true)
            event.preventDefault()
          } else if (PAGE_KEYS.concat(ARROW_KEYS).includes(event.key)) {
            keyboard = true
            const slideDirection = horizontal()
              ? slidingFromLeft() ? "from-left" : "from-right"
              : args.inverted ? "from-top" : "from-bottom"
            const isBackKey = (BACK_KEYS[slideDirection] as ReadonlyArray<string>).includes(event.key)
            const isSkipKey = PAGE_KEYS.includes(event.key) || (event.shiftKey && ARROW_KEYS.includes(event.key))
            const atIndex = valueIndexToChange
            const value = args.values[atIndex]!
            updateValues(
              getNextStepValue(value, {
                min: args.min,
                step: args.step,
                direction: isBackKey ? -1 : 1,
                multiplier: isSkipKey ? 10 : 1
              }),
              atIndex,
              true
            )
            event.preventDefault()
          }
        }
        const onPointerDown = (event: PointerEvent) => {
          if (!args.disabled) {
            valuesBeforeSlideStart = args.values
            keyboard = false
          }
          const target = event.target as HTMLElement
          target.setPointerCapture(event.pointerId)
          event.preventDefault()
          if (thumbs().includes(target)) target.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
          else if (!args.disabled) {
            updateValues(getValueFromPointer(event), getClosestValueIndex(args.values, getValueFromPointer(event)), false)
          }
        }
        const onPointerMove = (event: PointerEvent) => {
          const target = event.target as HTMLElement
          if (target.hasPointerCapture(event.pointerId) && !args.disabled) {
            updateValues(getValueFromPointer(event), valueIndexToChange, false)
          }
        }
        const onPointerUp = (event: PointerEvent) => {
          const target = event.target as HTMLElement
          if (target.hasPointerCapture(event.pointerId)) {
            target.releasePointerCapture(event.pointerId)
            rect = undefined
            if (!args.disabled && String(args.values) !== String(valuesBeforeSlideStart)) {
              send(SliderMessage.CommittedValues({ values: args.values }))
            }
          }
        }
        const onFocusIn = (event: FocusEvent) => {
          const index = thumbs().indexOf(event.target as HTMLElement)
          if (index >= 0) valueIndexToChange = index
        }

        const listeners: ReadonlyArray<readonly [string, EventListener]> = [
          ["keydown", onKeyDown as EventListener],
          ["pointerdown", onPointerDown as EventListener],
          ["pointermove", onPointerMove as EventListener],
          ["pointerup", onPointerUp as EventListener],
          ["focusin", onFocusIn as EventListener]
        ]
        const measure = () => {
          const thumb = thumbs()[0]
          if (thumb !== undefined) {
            send(SliderMessage.MeasuredThumb({ size: horizontal() ? thumb.offsetWidth : thumb.offsetHeight }))
          }
        }
        let observer: ResizeObserver | undefined
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            for (const [name, listener] of listeners) root.addEventListener(name, listener)
            const thumb = thumbs()[0]
            measure()
            if (thumb !== undefined && typeof ResizeObserver !== "undefined") {
              observer = new ResizeObserver(measure)
              observer.observe(thumb)
            }
          }),
          () =>
            Effect.sync(() => {
              for (const [name, listener] of listeners) root.removeEventListener(name, listener)
              observer?.disconnect()
            })
        )
        // `form`: the element with that id, else the closest form. The mount can run before the
        // root is attached to its parent, so look once the DOM is committed.
        const associatedForm = () =>
          args.form === undefined ? root.closest("form") : root.ownerDocument.getElementById(args.form)
        // The thumb's `isFormControl`: a `form` id, or a thumb inside a form.
        const initialValues = first.values
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            let cleanup: (() => void) | undefined
            const lookForForm = () => {
              send(SliderMessage.FoundForm({ inForm: args.form !== undefined || root.closest("form") !== null }))
              if (cleanup !== undefined) return
              const form = associatedForm()
              if (!(form instanceof HTMLFormElement)) return
              // Radix resets the values to the first render's when the form resets.
              const reset = () => {
                if (String(args.values) === String(initialValues)) return
                thumbs()[valueIndexToChange]?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
                send(SliderMessage.ChangedValues({ values: initialValues, commit: false }))
              }
              form.addEventListener("reset", reset)
              cleanup = () => form.removeEventListener("reset", reset)
            }
            lookForForm()
            const frame = requestAnimationFrame(lookForForm)
            return () => {
              cancelAnimationFrame(frame)
              cleanup?.()
            }
          }),
          (dispose) => Effect.sync(dispose)
        )
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              args = next
            })
          )
        )
      })
    )
)

/**
 * Radix's `SliderBubbleInput`: when the value changes the hidden input takes
 * it and fires a bubbling `input` event so a form listener sees the change.
 */
const BubbleValue = Mount.make(
  "SliderBubbleValue",
  { args: { value: Schema.optional(Schema.String) } },
  (node: unknown, first, changes) =>
    Effect.gen(function*() {
      let previous = first.value
      yield* Stream.runForEach(changes, ({ value }) =>
        Effect.sync(() => {
          if (previous === value || !(node instanceof HTMLInputElement) || value === undefined) {
            previous = value
            return
          }
          previous = value
          node.value = value
          node.dispatchEvent(new Event("input", { bubbles: true }))
        }))
      return Component.noop
    }).pipe(Effect.scoped)
)

// -----------------------------------------------------------------------------
// State: Radix's controllable values
// -----------------------------------------------------------------------------

const SliderState = Html.component({
  name: "Slider",
  props: Schema.Struct({
    value: Schema.optional(Schema.Array(Schema.Number)),
    defaultValue: Schema.optional(Schema.Array(Schema.Number)),
    min: Schema.Number,
    max: Schema.Number,
    step: Schema.Number,
    minStepsBetweenThumbs: Schema.Number,
    disabled: Schema.Boolean,
    orientation: Schema.Literals(["horizontal", "vertical"]),
    inverted: Schema.Boolean,
    preserveThumbOrder: Schema.Boolean,
    dir: Schema.Literals(["ltr", "rtl"]),
    form: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ values: Schema.Array(Schema.Number), thumbSize: Schema.Number, inForm: Schema.Boolean }),
  message: SliderMessage,
  events: SliderEvents
}).make({
  init: ($) => ({ values: $.props.defaultValue ?? [$.props.min], thumbSize: 0, inForm: false }),
  update: {
    // Radix calls `onValueCommit` inside the state updater, before `onChange` runs.
    ChangedValues: ($, { values, commit }) => {
      const step = $.props.value === undefined ? $.evolve({ values }) : $
      return (commit ? step.emit(SliderEvents.Committed({ values })) : step).emit(SliderEvents.Changed({ values }))
    },
    FoundForm: ($, { inForm }) => ($.model.inForm === inForm ? $.model : $.evolve({ inForm })),
    CommittedValues: ($, { values }) => $.emit(SliderEvents.Committed({ values })),
    MeasuredThumb: ($, { size }) => ($.model.thumbSize === size ? $.model : $.evolve({ thumbSize: size }))
  },
  parts: (p, model) => {
    const values = p.props.value ?? model.values
    return {
      values,
      thumbSize: model.thumbSize,
      inForm: model.inForm,
      control: p.part("span", (b) =>
        b.onMount(
          SliderControl({
            values,
            min: p.props.min,
            max: p.props.max,
            step: p.props.step,
            minStepsBetweenThumbs: p.props.minStepsBetweenThumbs,
            disabled: p.props.disabled,
            orientation: p.props.orientation,
            inverted: p.props.inverted,
            preserveThumbOrder: p.props.preserveThumbOrder,
            dir: p.props.dir,
            ...(p.props.form === undefined ? {} : { form: p.props.form })
          })
        ))
    }
  }
})

type KitParts = Parameters<Parameters<typeof SliderState>[1]["view"]>[0]

// -----------------------------------------------------------------------------
// Styled slider
// -----------------------------------------------------------------------------

export interface SliderOptions<M> {
  /** Tells two sliders in one view apart. */
  readonly key: string
  readonly className?: string | undefined
  /** Controlled values: the slider only reports `onValueChange`. */
  readonly value?: ReadonlyArray<number> | undefined
  readonly defaultValue?: ReadonlyArray<number> | undefined
  readonly onValueChange?: ((value: Array<number>) => M | undefined) | undefined
  /** When a drag or key press is done. */
  readonly onValueCommit?: ((value: Array<number>) => M | undefined) | undefined
  readonly min?: number | undefined
  readonly max?: number | undefined
  readonly step?: number | undefined
  readonly minStepsBetweenThumbs?: number | undefined
  readonly disabled?: boolean | undefined
  readonly orientation?: "horizontal" | "vertical" | undefined
  readonly inverted?: boolean | undefined
  /** Horizontal sliders only; `useDirection(dir)` falls back to `"ltr"`. */
  readonly dir?: "ltr" | "rtl" | undefined
  /** A key held by thumbs: keeps thumb `i` between its neighbours instead of re-sorting. */
  readonly preserveThumbOrder?: boolean | undefined
  /** Form field: the hidden input is named `name`, or `name[]` with several values. */
  readonly name?: string | undefined
  /** The id of the form the hidden input belongs to. */
  readonly form?: string | undefined
  /** Attributes for the root, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
}

/**
 * Radix `Slider` as the original draws it: a root span with a track, a range
 * and one thumb. Pointer capture drags it, Home, End, Page and arrow keys move
 * it.
 *
 * ```ts
 * Slider(h, { key: "volume", defaultValue: [50], max: 100, step: 1, attrs: { "aria-label": "Volume" } })
 * ```
 */
const Slider = <M>(h: Html.H<M>, options: SliderOptions<M>) => {
  const min = options.min ?? 0
  const max = options.max ?? 100
  const orientation = options.orientation ?? "horizontal"
  return SliderState(h, {
    key: options.key,
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      min,
      max,
      step: options.step ?? 1,
      minStepsBetweenThumbs: options.minStepsBetweenThumbs ?? 0,
      disabled: options.disabled ?? false,
      orientation,
      inverted: options.inverted ?? false,
      preserveThumbOrder: options.preserveThumbOrder ?? false,
      dir: options.dir ?? "ltr",
      ...(options.form === undefined ? {} : { form: options.form })
    },
    onEmit: {
      Changed: ({ values }) => options.onValueChange?.([...values]),
      Committed: ({ values }) => options.onValueCommit?.([...values])
    },
    view: (parts: KitParts) => {
      const horizontal = orientation === "horizontal"
      const inverted = options.inverted === true
      const disabled = options.disabled === true
      const values = parts.values
      const slidingFromLeft = (options.dir ?? "ltr") === "ltr" !== inverted
      const startEdge = horizontal ? (slidingFromLeft ? "left" : "right") : inverted ? "top" : "bottom"
      const endEdge = horizontal ? (slidingFromLeft ? "right" : "left") : inverted ? "bottom" : "top"
      const direction = (horizontal ? slidingFromLeft : !inverted) ? 1 : -1
      const flag = disabled ? "" : undefined
      const percentages = values.map((value) => convertValueToPercentage(value, min, max))
      const offsetStart = values.length > 1 ? Math.min(...percentages) : 0
      const offsetEnd = 100 - Math.max(...percentages)
      const value = values[0]
      const percent = value === undefined ? 0 : convertValueToPercentage(value, min, max)
      const offset = parts.thumbSize > 0 ? getThumbInBoundsOffset(parts.thumbSize, percent, direction) : 0
      return parts
        .control(h.span)
        .attr("class", cn("relative flex w-full touch-none select-none items-center", options.className))
        .attrs({
          "aria-disabled": disabled ? "true" : "false",
          "data-disabled": flag,
          "data-orientation": orientation,
          // Only the horizontal slider carries `dir`.
          dir: horizontal ? (options.dir ?? "ltr") : undefined,
          style: `--radix-slider-thumb-transform:${horizontal ? "translateX(-50%)" : "translateY(50%)"}`,
          ...options.attrs
        })
        .children(
          h.span
            .attr("class", "relative h-2 w-full grow overflow-hidden rounded-full bg-secondary")
            .attrs({ "data-disabled": flag, "data-orientation": orientation })
            .children(
              h.span
                .attr("class", "absolute h-full bg-primary shadow-[inset_0_0.0625rem_0_oklch(1_0_0/0.1)]")
                .attrs({
                  "data-disabled": flag,
                  "data-orientation": orientation,
                  style: `${startEdge}:${offsetStart}%;${endEdge}:${offsetEnd}%`
                })
            ),
          h.span
            .attr(
              "style",
              `transform: var(--radix-slider-thumb-transform); position: absolute; ${startEdge}: calc(${percent}% ${offset < 0 ? "-" : "+"} ${Math.abs(offset)}px);`
            )
            .children(
              h.span
                .attr(
                  "class",
                  "block h-5 w-5 rounded-full border-2 border-primary bg-background ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50"
                )
                .attrs({
                  role: "slider",
                  // The thumb's `aria-label`: `getLabel(index, values.length)`.
                  "aria-label": getLabel(0, values.length),
                  "aria-valuemin": String(min),
                  "aria-valuenow": value === undefined ? undefined : String(value),
                  "aria-valuemax": String(max),
                  "aria-orientation": orientation,
                  "data-orientation": orientation,
                  "data-disabled": flag,
                  "data-radix-collection-item": "",
                  tabindex: disabled ? undefined : "0",
                  style: value === undefined ? "display: none;" : undefined
                })
            ),
          // `isFormControl`: a `form` id, or a thumb inside a form.
          ...(options.form !== undefined || parts.inForm
            ? [
              h.input
                .key("bubble")
                .attrs({
                  style: "display: none;",
                  name: resolveName(options.name, values.length),
                  form: options.form,
                  value: value === undefined ? undefined : String(value)
                })
                .onMount(BubbleValue({ ...(value === undefined ? {} : { value: String(value) }) }))
            ]
            : [])
        ) as any
    }
  })
}

export { Slider }
