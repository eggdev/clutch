import { cva, type VariantProps } from "class-variance-authority"
import type { Html } from "effect/ui/html"
import type { View } from "effect/ui"

import { cn } from "@/lib/utils"
import { BoolState, type BoolParts } from "./_bool-state"

const toggleVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors hover:bg-muted hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline: "border border-input bg-transparent hover:bg-accent hover:text-accent-foreground"
      },
      size: {
        default: "h-10 px-3",
        sm: "h-9 px-2.5",
        lg: "h-11 px-5"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
)

export interface ToggleOptions<M, C extends View.Children<M> = View.Children<M>> extends VariantProps<typeof toggleVariants> {
  /** Tells two toggles in one view apart. */
  readonly key: string
  readonly className?: string | undefined
  /** Controlled value: the toggle only reports `onPressedChange`. */
  readonly pressed?: boolean | undefined
  readonly defaultPressed?: boolean | undefined
  readonly onPressedChange?: ((pressed: boolean) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  /** Other attributes for the button, such as `aria-label`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
  readonly children?: C | undefined
}

/**
 * Radix `Toggle` as the original draws it: a `button[aria-pressed]` with
 * `data-state="on|off"`.
 *
 * ```ts
 * Toggle(h, { key: "bold", variant: "outline", attrs: { "aria-label": "Bold" }, children: ["Bold"] })
 * ```
 */
const Toggle = <M, C extends View.Children<M> = []>(h: Html.H<M>, options: ToggleOptions<M, C>) =>
  BoolState(h, {
    key: `toggle:${options.key}`,
    props: {
      ...(options.pressed === undefined ? {} : { checked: options.pressed }),
      ...(options.defaultPressed === undefined ? {} : { defaultChecked: options.defaultPressed }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled })
    },
    onEmit: { Changed: ({ checked }) => options.onPressedChange?.(checked) },
    view: (s: BoolParts) => {
      const pressed = s.checked
      const disabled = options.disabled === true
      return s
        .press(h.button)
        .attr("class", cn(toggleVariants({ variant: options.variant, size: options.size, className: options.className })))
        .attrs({
          type: "button",
          "aria-pressed": pressed ? "true" : "false",
          "data-state": pressed ? "on" : "off",
          "data-disabled": disabled ? "" : undefined,
          ...options.attrs
        })
        .disabled(disabled)
        .children(...((options.children ?? []) as View.Children<M>)) as any
    }
  })

export { Toggle, toggleVariants }
