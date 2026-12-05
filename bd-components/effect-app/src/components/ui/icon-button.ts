import { cva, type VariantProps } from "class-variance-authority"
import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Icon Button: square/circle button for icon-only actions.
// The `<button>` has no `type`, as the original does (it submits a form).

const iconButtonVariants = cva(
  "relative inline-flex items-center justify-center shrink-0 outline-none transition duration-base ease-out focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-primary/30",
        secondary: "bg-secondary text-foreground hover:bg-secondary/80 ring-1 ring-border focus-visible:ring-2 focus-visible:ring-foreground/20",
        ghost: "text-muted-foreground hover:bg-secondary hover:text-foreground",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/85",
        outline: "border border-border bg-background text-foreground hover:bg-secondary",
      },
      size: {
        xs: "h-7 w-7 rounded-lg text-xs",
        sm: "h-8 w-8 rounded-lg text-sm",
        default: "h-9 w-9 rounded-[0.625rem] text-sm",
        lg: "h-10 w-10 rounded-[0.625rem] text-base",
        xl: "h-11 w-11 rounded-[0.75rem] text-base",
      },
      corners: {
        square: "",
        circle: "rounded-full",
      },
    },
    defaultVariants: {
      variant: "ghost",
      size: "default",
      corners: "square",
    },
  }
)

/** Any element builder: the `asChild` target. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyBuilder = { readonly attr: (name: string, value: string | undefined) => any }

export interface IconButtonOptions<B extends AnyBuilder = AnyBuilder>
  extends VariantProps<typeof iconButtonVariants> {
  readonly className?: string | undefined
  /** `asChild`: the classes go on this element, such as `h.a.attr("href", "/x")`. */
  readonly element?: B | undefined
}

type IconButtonElement<M> = ReturnType<Html.H<M>["button"]["attr"]>

function IconButton<M>(h: Html.H<M>, options?: IconButtonOptions<IconButtonElement<M>>): IconButtonElement<M>
function IconButton<M, B extends AnyBuilder>(h: Html.H<M>, options: IconButtonOptions<B> & { readonly element: B }): B
function IconButton<M>(h: Html.H<M>, options: IconButtonOptions<AnyBuilder> = {}): AnyBuilder {
  const { className, variant, size, corners, element } = options
  const base = element ?? h.button
  return base.attr(
    "class",
    cn(element === undefined ? undefined : currentClass(element), iconButtonVariants({ variant, size, corners, className }))
  )
}

// Radix Slot joins the slot's className with the child's: keep any classes
// the caller already put on `element`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const currentClass = (builder: AnyBuilder): string | undefined => (builder as any).elementAttrs?.class

export { IconButton, iconButtonVariants }
