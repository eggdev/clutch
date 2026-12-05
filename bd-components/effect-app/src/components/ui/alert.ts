import { cva, type VariantProps } from "class-variance-authority"
import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

const alertVariants = cva(
  "relative w-full rounded-lg border p-4 [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-0.1875rem] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-foreground",
  {
    variants: {
      variant: {
        default: "bg-background text-foreground",
        destructive:
          "border-destructive/50 text-destructive dark:border-destructive [&>svg]:text-destructive"
      }
    },
    defaultVariants: {
      variant: "default"
    }
  }
)

export interface AlertOptions extends VariantProps<typeof alertVariants> {
  readonly className?: string | undefined
}

/** `<Alert>`: a `role="alert"` `<div>`. Chain `AlertTitle` and `AlertDescription` as children. */
const Alert = <M>(h: Html.H<M>, options: AlertOptions = {}) =>
  h.div
    .attr("role", "alert")
    .attr("class", cn(alertVariants({ variant: options.variant }), options.className))

export interface AlertPartOptions {
  readonly className?: string | undefined
}

/** `<AlertTitle>`: an `<h5>`. */
const AlertTitle = <M>(h: Html.H<M>, options: AlertPartOptions = {}) =>
  h.h5.attr("class", cn("mb-1 font-medium leading-none tracking-tight", options.className))

/** `<AlertDescription>`: a `<div>`. */
const AlertDescription = <M>(h: Html.H<M>, options: AlertPartOptions = {}) =>
  h.div.attr("class", cn("text-sm [&_p]:leading-relaxed", options.className))

export { Alert, AlertTitle, AlertDescription, alertVariants }
