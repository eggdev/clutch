import type { Html } from "effect/ui/html"
import type { View } from "effect/ui"

import { Icon, X } from "@/lib/icons"
import { cn } from "@/lib/utils"

// Notification: alert/notification item.
// The original's `onDismiss` callback is `onDismiss` here: it returns the
// message for the dismiss click (or `undefined`), and the caller removes the
// notification from its own state.

export interface NotificationOptions<M> {
  readonly icon?: View.Input<M, unknown> | undefined
  readonly title: string
  readonly description?: string | undefined
  readonly action?: View.Input<M, unknown> | undefined
  readonly onDismiss?: (() => M | undefined) | undefined
  readonly variant?: "default" | "success" | "warning" | "destructive" | undefined
  readonly unread?: boolean | undefined
  readonly className?: string | undefined
}

const variantClasses = {
  default: "border-border",
  success: "border-emerald-200 bg-emerald-50/50",
  warning: "border-orange-200 bg-orange-50/50",
  destructive: "border-destructive/20 bg-destructive/5",
}

const Notification = <M>(h: Html.H<M>, options: NotificationOptions<M>) => {
  const { icon, title, description, action, onDismiss, variant = "default", unread, className } = options
  return h.div
    .attr(
      "class",
      cn(
        "relative flex gap-3 rounded-[0.75rem] border bg-background p-4",
        "shadow-[0_0.0625rem_0.125rem_0_oklch(0_0_0/0.04)]",
        variantClasses[variant],
        className
      )
    )
    .children(
      unread
        ? h.div.attr("class", "absolute right-3 top-3 h-2 w-2 rounded-full bg-primary")
        : null,
      icon
        ? h.div
            .attr(
              "class",
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground"
            )
            .children(icon)
        : null,
      h.div.attr("class", "flex flex-1 flex-col gap-1 min-w-0").children(
        h.p.attr("class", "text-sm font-medium text-foreground").children(title),
        description === undefined
          ? null
          : h.p.attr("class", "text-sm text-muted-foreground").children(description),
        action === undefined ? null : h.div.attr("class", "mt-2").children(action)
      ),
      onDismiss === undefined
        ? null
        : h.button
            .attr("class", "shrink-0 text-muted-foreground hover:text-foreground transition-colors")
            .on("click", () => onDismiss())
            .children(
              Icon(h, X, { className: "h-4 w-4" }),
              h.span.attr("class", "sr-only").children("Dismiss")
            )
    )
}

export { Notification }
