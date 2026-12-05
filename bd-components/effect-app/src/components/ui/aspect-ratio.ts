import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

// AspectRatio: Radix AspectRatio. An outer wrapper with the padding-bottom
// trick, and the inner element (the caller's chain) absolutely filling it.

export interface AspectRatioOptions {
  /** width / height. Radix's default is 1. */
  readonly ratio?: number | undefined
  readonly className?: string | undefined
}

const AspectRatio = <M>(h: Html.H<M>, options: AspectRatioOptions = {}) => {
  const ratio = options.ratio ?? 1 / 1
  return h.div
    .style({ position: "absolute", top: "0", right: "0", bottom: "0", left: "0" })
    .attr("class", cn(options.className) || undefined)
    .forward((inner) =>
      h.div
        .style({ position: "relative", width: "100%", paddingBottom: `${100 / ratio}%` })
        .attr("data-radix-aspect-ratio-wrapper", "")
        .children(inner)
    )
}

export { AspectRatio }
