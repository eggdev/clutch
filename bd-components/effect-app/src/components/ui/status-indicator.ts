import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// Status Indicator: presence/status dot with optional label.

export type StatusType = "online" | "offline" | "busy" | "away" | "idle"

const statusConfig = {
  online: { label: "Online", className: "bg-emerald-500" },
  offline: { label: "Offline", className: "bg-muted-foreground/40" },
  busy: { label: "Busy", className: "bg-destructive" },
  away: { label: "Away", className: "bg-orange-400" },
  idle: { label: "Idle", className: "bg-yellow-400" }
} satisfies Record<StatusType, { label: string; className: string }>

const dotSizes = {
  sm: "h-1.5 w-1.5",
  md: "h-2.5 w-2.5",
  lg: "h-3.5 w-3.5"
} as const

export interface StatusIndicatorOptions {
  readonly status: StatusType
  readonly showLabel?: boolean | undefined
  readonly size?: keyof typeof dotSizes | undefined
  readonly pulse?: boolean | undefined
  readonly className?: string | undefined
}

const StatusIndicator = <M>(h: Html.H<M>, options: StatusIndicatorOptions) => {
  const { status, showLabel, pulse, className } = options
  const config = statusConfig[status]
  return h.div.attr("class", cn("flex items-center gap-1.5", className)).children(
    h.span.attr("class", "relative flex shrink-0").children(
      pulse && status === "online"
        ? h.span.attr(
            "class",
            cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-75", config.className)
          )
        : null,
      h.span.attr("class", cn("relative inline-flex rounded-full", dotSizes[options.size ?? "md"], config.className))
    ),
    showLabel ? h.span.attr("class", "text-xs font-medium text-muted-foreground").children(config.label) : null
  )
}

export interface AvatarStatusOptions {
  readonly status: StatusType
  readonly className?: string | undefined
}

/** A status dot over the corner of an avatar. The avatar's root must be `relative`. */
const AvatarStatus = <M>(h: Html.H<M>, options: AvatarStatusOptions) =>
  h.span.attr(
    "class",
    cn(
      "absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full ring-2 ring-background",
      statusConfig[options.status].className,
      options.className
    )
  )

export { StatusIndicator, AvatarStatus }
