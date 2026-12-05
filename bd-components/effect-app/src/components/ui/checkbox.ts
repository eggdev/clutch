import { animate, hover, motionValue, press } from "motion"
import { Effect, Queue, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { BubbleInput } from "./_bubble"

/** Radix's `CheckedState`. */
export type CheckedState = boolean | "indeterminate"
const CheckedSchema = Schema.Union([Schema.Boolean, Schema.Literal("indeterminate")])

export interface CheckboxOptions<M> {
  /** Tells two checkboxes in one view apart. */
  readonly key?: string | undefined
  readonly id?: string | undefined
  readonly className?: string | undefined
  /**
   * The original keeps its own state seeded from `checked ?? defaultChecked`
   * and copies `!!checked` into it whenever the `checked` prop changes (so a
   * controlled `"indeterminate"` settles as checked, and a parent that ignores
   * `onCheckedChange` still sees the box toggle). The port does the same.
   */
  readonly checked?: CheckedState | undefined
  /** `"indeterminate"` renders `data-state="indeterminate"`, `aria-checked="mixed"`. */
  readonly defaultChecked?: CheckedState | undefined
  readonly onCheckedChange?: ((checked: boolean) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  readonly required?: boolean | undefined
  /** Form field. Inside a `<form>` the checkbox adds Radix's hidden input. */
  readonly name?: string | undefined
  readonly value?: string | undefined
  /** Other attributes for the button, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
}

/**
 * The check mark's draw-on animation: motion's `pathLength` as a spring
 * (0.3s drawing in, 0.1s drawing out, no bounce), written the way
 * motion/react writes an SVG path: `stroke-dasharray="<length> 1"` over
 * `pathLength="1"`, and a butt cap while nothing is drawn.
 */
const DrawCheck = Mount.make(
  "CheckboxDrawCheck",
  { args: { checked: Schema.Boolean } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof SVGElement)) {
        yield* Stream.runDrain(changes)
        return Component.noop
      }
      const length = motionValue(args.checked ? 1 : 0)
      const write = (value: number) => {
        node.setAttribute("stroke-dasharray", `${value} 1`)
        node.setAttribute("stroke-linecap", value === 0 ? "none" : "round")
      }
      const stop = length.on("change", write)
      let controls: { stop: () => void } | undefined
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          controls?.stop()
          stop()
        })
      )
      yield* Stream.runForEach(changes, ({ checked }) =>
        Effect.sync(() => {
          controls?.stop()
          write(length.get())
          controls = animate(length, checked ? 1 : 0, {
            type: "spring",
            bounce: 0,
            duration: checked ? 0.3 : 0.1
          })
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

const CheckboxMessage = UiSchema.TaggedEnum({
  ClickedRoot: {},
  PressedEnter: {},
  /** The original's `useEffect(() => { if (checked !== undefined) setIsChecked(!!checked) }, [checked])`. */
  PropChanged: { checked: Schema.Boolean }
})

const CheckboxEvents = UiSchema.TaggedEnum({ Changed: { checked: Schema.Boolean } })

/**
 * `whileHover={{ scale: 1.05 }}` and `whileTap={{ scale: 0.95 }}` on the
 * button, with motion/react's resting state: after the last gesture ends the
 * scale returns to 1 and the inline transform reads `none`. It also runs the
 * original's effect on the `checked` prop: on mount and whenever the prop
 * changes (not on re-renders that keep it), `!!checked` goes into the state.
 */
const ButtonBehavior = Mount.makeStream(
  "CheckboxButtonBehavior",
  { args: { controlled: Schema.optional(CheckedSchema) } },
  (node: unknown, args, changes) =>
    Stream.callback<typeof CheckboxMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        let hovering = false
        let pressing = false
        let controls: { stop: () => void } | undefined
        const settle = () => {
          const scale = pressing ? 0.95 : hovering ? 1.05 : 1
          controls?.stop()
          const running = animate(node, { scale }, {})
          controls = running
          if (scale === 1) {
            running.finished.then(() => {
              if (controls === running && !hovering && !pressing) node.style.transform = "none"
            }, () => undefined)
          }
        }
        const stopHover = hover(node, () => {
          hovering = true
          settle()
          return () => {
            hovering = false
            settle()
          }
        })
        const stopPress = press(node, () => {
          pressing = true
          settle()
          return () => {
            pressing = false
            settle()
          }
        })
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            controls?.stop()
            stopHover()
            stopPress()
          })
        )
        let last: CheckedState | undefined
        let first = true
        const sync = (controlled: CheckedState | undefined) => {
          const changed = first || controlled !== last
          first = false
          last = controlled
          if (changed && controlled !== undefined) {
            Queue.offerUnsafe(queue, CheckboxMessage.PropChanged({ checked: !!controlled }))
          }
        }
        sync(args.controlled)
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (now) => Effect.sync(() => sync(now.controlled)))
        )
      })
    )
)

/** Radix's controllable boolean as the original uses it: always controlled by its own state. */
const CheckboxState = Html.component({
  name: "Checkbox",
  props: Schema.Struct({
    checked: Schema.optional(CheckedSchema),
    defaultChecked: Schema.optional(CheckedSchema),
    disabled: Schema.optional(Schema.Boolean)
  }),
  model: Schema.Struct({ checked: CheckedSchema }),
  message: CheckboxMessage,
  events: CheckboxEvents
}).make({
  // `useState(checked ?? defaultChecked ?? false)`
  init: ($) => ({ checked: $.props.checked ?? $.props.defaultChecked ?? false }),
  update: {
    ClickedRoot: ($) => {
      if ($.props.disabled === true) return $.model
      // `setChecked((prev) => isIndeterminate(prev) ? true : !prev)`
      const checked = $.model.checked === "indeterminate" ? true : !$.model.checked
      return $.evolve({ checked }).emit(CheckboxEvents.Changed({ checked }))
    },
    // Radix cancels Enter so only Space toggles the checkbox.
    PressedEnter: ($) => $.model,
    PropChanged: ($, { checked }) => ($.model.checked === checked ? $.model : $.evolve({ checked }))
  },
  parts: (p, model) => ({
    checked: model.checked,
    button: p.part("button", (b, config: { readonly controlled: CheckedState | undefined }) =>
      b
        .on("click", CheckboxMessage.ClickedRoot())
        .on("keydown", ({ key }) => (key === "Enter" ? CheckboxMessage.PressedEnter() : undefined), {
          preventDefault: true
        })
        .onMount(ButtonBehavior(config.controlled === undefined ? {} : { controlled: config.controlled })))
  })
})
type CheckboxParts = Parameters<Parameters<typeof CheckboxState>[1]["view"]>[0]

/**
 * Radix `Checkbox` as the original draws it (`asChild` over a
 * `motion.button`): a `button[role=checkbox]` that grows on hover, shrinks on
 * press and draws a check mark.
 *
 * ```ts
 * Checkbox(h, { id: "terms", defaultChecked: true })
 * ```
 */
const Checkbox = <M>(h: Html.H<M>, options: CheckboxOptions<M>) =>
  CheckboxState(h, {
    key: `checkbox:${options.key ?? options.id ?? ""}`,
    props: {
      ...(options.checked === undefined ? {} : { checked: options.checked }),
      ...(options.defaultChecked === undefined ? {} : { defaultChecked: options.defaultChecked }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled })
    },
    onEmit: { Changed: ({ checked }) => options.onCheckedChange?.(checked) },
    view: (s: CheckboxParts) => {
      const checked = s.checked
      const on = checked !== false
      const disabled = options.disabled === true
      return s
        .button(h.button, { controlled: options.checked })
        .attr(
          "class",
          // Radix's Slot joins the root's classes with the button's own.
          `${
            cn(
              "peer h-4 w-4 shrink-0 rounded-sm border border-primary ring-offset-background transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=checked]:border-transparent data-[state=checked]:text-primary-foreground data-[state=checked]:shadow-[0_0_0_0.0625rem_color-mix(in_oklch,var(--primary)_55%,transparent),0_0.0625rem_0.1875rem_oklch(0_0_0/0.4),inset_0_0.0625rem_0_oklch(1_0_0/0.1)]",
              options.className
            )
          } flex items-center justify-center p-0`
        )
        .attrs({
          type: "button",
          role: "checkbox",
          "aria-checked": checked === "indeterminate" ? "mixed" : checked ? "true" : "false",
          "aria-required": options.required === true ? "true" : undefined,
          "data-state": checked === "indeterminate" ? "indeterminate" : checked ? "checked" : "unchecked",
          "data-disabled": disabled ? "" : undefined,
          value: options.value ?? "on",
          id: options.id,
          // motion adds the tab stop to an element that handles `whileTap`.
          tabindex: "0",
          ...options.attrs
        })
        .disabled(disabled)
        .children(
          h.svg
            .attrs({
              viewBox: "0 0 14 14",
              class: "h-4 w-4",
              fill: "none",
              "stroke-width": "2",
              stroke: "currentColor",
              "stroke-linejoin": "round"
            })
            .onMount(
              BubbleInput({
                type: "checkbox",
                checked: checked === true,
                indeterminate: checked === "indeterminate",
                value: options.value ?? "on",
                ...(options.name === undefined ? {} : { name: options.name }),
                ...(options.required === undefined ? {} : { required: options.required }),
                disabled
              })
            )
            .children(
              h.path
                .attrs({
                  d: "M2 6l4 4 6-6",
                  pathLength: "1",
                  "stroke-dasharray": on ? "1 1" : "0 1",
                  "stroke-dashoffset": "0",
                  "stroke-linecap": on ? "round" : "none"
                })
                .onMount(DrawCheck({ checked: on }))
            )
        ) as any
    }
  })

export { Checkbox }
