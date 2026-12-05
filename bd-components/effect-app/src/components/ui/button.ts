import { cva, type VariantProps } from "class-variance-authority"
import type { Html } from "effect/ui/html"

import { Icon, LoaderCircle } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Button — dark developer tool, purple (#5e6ad2) primary
// Real linear.app treatment: gradient fill, 1px border ring, subtle drop shadow
// Secondary: dark panel with border, ghost understated

const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "text-sm font-medium",
    "rounded-md transition-all duration-fast ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0",
    "disabled:pointer-events-none disabled:opacity-40",
    "active:scale-[0.98] active:brightness-95",
  ].join(" "),
  {
    variants: {
      variant: {
        // Primary — gradient fill + border ring + drop shadow.
        // Ring color is derived from --primary via color-mix so theme overrides
        // (orange, green, etc.) automatically retint the ring.
        default:
          "bg-primary text-primary-foreground " +
          "shadow-[0_0_0_0.0625rem_color-mix(in_oklch,var(--primary)_55%,transparent),0_0.0625rem_0.1875rem_oklch(0_0_0/0.4),inset_0_0.0625rem_0_oklch(1_0_0/0.1)] " +
          "hover:bg-primary/90 hover:shadow-[0_0_0_0.0625rem_color-mix(in_oklch,var(--primary)_70%,transparent),0_0.125rem_0.375rem_oklch(0_0_0/0.4),inset_0_0.0625rem_0_oklch(1_0_0/0.12)]",
        // Secondary: dark panel, border, subtle shadow
        secondary:
          "bg-secondary text-secondary-foreground " +
          "border border-border " +
          "shadow-[0_0.0625rem_0.125rem_oklch(0_0_0/0.2)] " +
          "hover:bg-accent hover:border-border/60 hover:shadow-[0_0.0625rem_0.25rem_oklch(0_0_0/0.3)]",
        // Outline: transparent with full border
        outline:
          "border border-border bg-transparent text-foreground " +
          "hover:bg-secondary hover:border-border/80",
        // Ghost: no background, understated
        ghost:
          "bg-transparent text-muted-foreground " +
          "hover:bg-secondary hover:text-foreground",
        // Destructive
        destructive:
          "bg-destructive text-destructive-foreground " +
          "shadow-[0_0_0_0.0625rem_oklch(0.6368_0.2078_25.3313/0.4),0_0.0625rem_0.1875rem_oklch(0_0_0/0.3)] " +
          "hover:bg-destructive/90",
        // Link
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm:      "h-8 px-3 text-xs rounded-md",
        default: "h-9 px-4",
        lg:      "h-10 px-6 text-sm",
        icon:    "h-9 w-9",
        "icon-sm": "h-8 w-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/** Any element builder: the `asChild` target. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyBuilder = { readonly attr: (name: string, value: string | undefined) => any }

export interface ButtonOptions<B extends AnyBuilder = AnyBuilder> extends VariantProps<typeof buttonVariants> {
  readonly className?: string | undefined
  readonly loading?: boolean | undefined
  readonly disabled?: boolean | undefined
  /**
   * `asChild`: put the button's classes and state on this element instead of
   * a `<button>`, such as `h.a.attr("href", "/docs")`. The caller adds its
   * children.
   */
  readonly element?: B | undefined
}

/**
 * A button. Returns the `<button>` builder (or `element`'s), so the caller
 * chains handlers and children: `Button(h, { variant: "outline" }).on("click", Msg.Saved()).children("Save")`.
 */
type ButtonElement<M> = ReturnType<Html.H<M>["button"]["attr"]>

function Button<M>(h: Html.H<M>, options?: ButtonOptions<ButtonElement<M>>): ButtonElement<M>
function Button<M, B extends AnyBuilder>(h: Html.H<M>, options: ButtonOptions<B> & { readonly element: B }): B
function Button<M>(h: Html.H<M>, options: ButtonOptions<AnyBuilder> = {}): AnyBuilder {
  const { className, variant, size, loading = false, disabled = false, element } = options
  const asChild = element !== undefined
  let b = (element ?? h.button.attr("type", "button")) as ButtonElement<M>
  b = b
    .attr("class", cn(element === undefined ? undefined : currentClass(element), buttonVariants({ variant, size, className })))
    .attr("aria-busy", loading ? "true" : undefined)
    .attr("disabled", disabled || loading ? "" : undefined)
  if (!asChild && loading) b = b.children(Icon(h, LoaderCircle, { className: "size-4 animate-spin" })) as typeof b
  return b
}

// Radix Slot joins the slot's className with the child's: keep any classes
// the caller already put on `element`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const currentClass = (builder: AnyBuilder): string | undefined => (builder as any).elementAttrs?.class

export { Button, buttonVariants }
