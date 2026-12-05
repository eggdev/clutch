import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { BoolState, type BoolParts } from "./_bool-state"
import { BubbleInput } from "./_bubble"

export interface SwitchOptions<M> {
  /** Tells two switches in one view apart. */
  readonly key?: string | undefined
  readonly id?: string | undefined
  readonly className?: string | undefined
  /** Controlled value: the switch only reports `onCheckedChange`. */
  readonly checked?: boolean | undefined
  readonly defaultChecked?: boolean | undefined
  readonly onCheckedChange?: ((checked: boolean) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  readonly required?: boolean | undefined
  /** Form field. Inside a `<form>` the switch adds Radix's hidden input. */
  readonly name?: string | undefined
  readonly value?: string | undefined
  /** Other attributes for the button, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
}

/**
 * Radix `Switch` styled as the original: a `button[role=switch]` with
 * `data-state`, and a thumb span.
 *
 * ```ts
 * Switch(h, { key: "airplane", id: "airplane", defaultChecked: true })
 * ```
 */
const Switch = <M>(h: Html.H<M>, options: SwitchOptions<M>) =>
  BoolState(h, {
    key: `switch:${options.key ?? options.id ?? ""}`,
    props: {
      ...(options.checked === undefined ? {} : { checked: options.checked }),
      ...(options.defaultChecked === undefined ? {} : { defaultChecked: options.defaultChecked }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled })
    },
    onEmit: { Changed: ({ checked }) => options.onCheckedChange?.(checked) },
    view: (s: BoolParts) => {
      const checked = s.checked
      const disabled = options.disabled === true
      const state = checked ? "checked" : "unchecked"
      return s
        .press(h.button)
        .attr(
          "class",
          cn(
            "group/switch peer inline-flex h-[1.5rem] w-[2.75rem] shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=unchecked]:bg-input data-[state=checked]:bg-primary data-[state=checked]:shadow-[0_0_0_0.0625rem_color-mix(in_oklch,var(--primary)_55%,transparent),0_0.0625rem_0.1875rem_oklch(0_0_0/0.4),inset_0_0.0625rem_0_oklch(1_0_0/0.1)]",
            options.className
          )
        )
        .attrs({
          type: "button",
          role: "switch",
          "aria-checked": checked ? "true" : "false",
          "aria-required": options.required === true ? "true" : undefined,
          "data-state": state,
          "data-disabled": disabled ? "" : undefined,
          value: options.value ?? "on",
          id: options.id,
          ...options.attrs
        })
        .disabled(disabled)
        .onMount(
          BubbleInput({
            type: "checkbox",
            checked,
            value: options.value ?? "on",
            ...(options.name === undefined ? {} : { name: options.name }),
            ...(options.required === undefined ? {} : { required: options.required }),
            disabled
          })
        )
        .children(
          h.span
            .attr(
              "class",
              "pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0 data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0 origin-left data-[state=checked]:origin-right rtl:origin-right rtl:data-[state=checked]:origin-left transition-[translate,scale,transform-origin,background-color,box-shadow] duration-[260ms,140ms,0ms,150ms,150ms] delay-[0ms,0ms,140ms,0ms,0ms] ease-out motion-safe:group-active/switch:scale-x-[1.18] motion-reduce:transition-none"
            )
            .attrs({ "data-state": state, "data-disabled": disabled ? "" : undefined })
        ) as any
    }
  })

export { Switch }
