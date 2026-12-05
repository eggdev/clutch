import { cva, type VariantProps } from "class-variance-authority"
import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Badge: rounded-full, h-4/h-5/h-6, px-2, text-xs uppercase

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "bg-secondary text-foreground border border-border",
        primary: "bg-primary text-primary-foreground",
        secondary: "bg-primary/20 text-[color:oklch(0.875_0.061_275.2)]",
        destructive: "bg-destructive text-destructive-foreground",
        error: "bg-destructive/39 text-[color:oklch(0.875_0.066_25.7)]",
        info: "bg-primary/20 text-[color:oklch(0.875_0.061_275.2)]",
        "destructive-light": "bg-destructive/39 text-[color:oklch(0.875_0.066_25.7)]",
        success: "text-white bg-[color:oklch(0.546_0.119_162.5)]",
        "success-light": "bg-[color:oklch(0.696_0.17_162.5/0.14)] text-[color:oklch(0.875_0.118_165.6)]",
        warning: "text-white bg-[color:oklch(0.575_0.158_47.6)]",
        "warning-light": "bg-[color:oklch(0.705_0.213_47.6/0.16)] text-[color:oklch(0.875_0.069_38.4)]",
        outline: "border border-border text-foreground bg-transparent"
      },
      size: {
        // Sm=h-4 (16px), md=h-5 (20px), lg=h-6 (24px)
        sm: "h-4 gap-1 px-1.5 text-[0.625rem] uppercase tracking-wide",
        default: "h-5 gap-1.5 px-2 text-xs",
        lg: "h-6 gap-1.5 px-2.5 text-xs"
      }
    },
    defaultVariants: {
      variant: "default",
      size: "default"
    }
  }
)

export interface BadgeOptions extends VariantProps<typeof badgeVariants> {
  readonly className?: string | undefined
}

/** A `<div>` badge. The caller chains its children. */
const Badge = <M>(h: Html.H<M>, options: BadgeOptions = {}) =>
  h.div.attr("class", cn(badgeVariants({ variant: options.variant, size: options.size }), options.className))

export { Badge, badgeVariants }
