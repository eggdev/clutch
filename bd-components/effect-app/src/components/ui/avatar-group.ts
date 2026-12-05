import type { Html } from "effect/ui/html"

import { Avatar } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

// Avatar Group: overlapping avatars with ring border
// Sizes: sm (24px), md (32px), lg (40px)

export interface AvatarGroupItem {
  readonly src?: string | undefined
  readonly alt?: string | undefined
  readonly fallback?: string | undefined
}

export interface AvatarGroupOptions {
  /** Tells two groups in one view apart, as `key` does for a component. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<AvatarGroupItem>
  readonly max?: number | undefined
  readonly size?: "sm" | "md" | "lg" | undefined
  readonly className?: string | undefined
}

const sizeClasses = {
  sm: "h-6 w-6 text-xs",
  md: "h-8 w-8 text-xs",
  lg: "h-10 w-10 text-sm"
} as const

const AvatarGroup = <M>(h: Html.H<M>, options: AvatarGroupOptions) => {
  const { items, max = 5, size = "md", className } = options
  const visible = items.slice(0, max)
  const remaining = items.length - max
  const sizeClass = sizeClasses[size]
  // Each avatar is a keyed component, and keys must be unique on the page.
  const uid = h.id("avatar-group", options.key)
  return h.div.attr("class", cn("flex -space-x-2", className)).children(
    visible.map((item, i) =>
      Avatar(h, {
        key: `${uid}-${i}`,
        ...(item.src === undefined ? {} : { src: item.src }),
        view: (avatar) =>
          avatar
            .root({ className: cn(sizeClass, "ring-2 ring-background", className) })
            .children(
              avatar.image({ ...(item.alt === undefined ? {} : { alt: item.alt }) }),
              avatar.fallback()?.children(item.fallback ?? "?")
            )
      })
    ),
    remaining > 0
      ? h.div
          .attr(
            "class",
            cn(
              sizeClass,
              "flex items-center justify-center rounded-full bg-secondary ring-2 ring-background font-medium text-muted-foreground"
            )
          )
          .children(`+${remaining}`)
      : null
  )
}

export { AvatarGroup }
