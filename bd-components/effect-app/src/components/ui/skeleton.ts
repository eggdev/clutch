import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

export interface SkeletonOptions {
  readonly className?: string | undefined
}

const Skeleton = <M>(h: Html.H<M>, options: SkeletonOptions = {}) =>
  h.div.attr("class", cn("animate-pulse rounded-md bg-muted", options.className))

export { Skeleton }
