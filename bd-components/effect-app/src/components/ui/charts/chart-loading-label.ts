import { motionEl } from "@/lib/motion"
import { cn } from "@/lib/utils"
import type { AnyH } from "./chart-context"
import { LINE_LOADING_PULSE_EASE, LOADING_LABEL_EXIT_S, LOADING_LABEL_EXIT_Y_PX } from "./line-loading-timing"
import { ShimmeringText } from "./shimmering-text"

export interface ChartLoadingLabelOptions {
  /** Label shown centered over the chart. */
  text?: string
  className?: string | undefined
  /** Animate down, fade, and blur during loading -> ready handoff. */
  exiting?: boolean
}

export function ChartLoadingLabel(h: AnyH, options: ChartLoadingLabelOptions) {
  const { text = "Loading", className, exiting = false } = options
  if (!text.trim()) return null
  return motionEl(
    h.div
      .attr("aria-live", "polite")
      .attr("class", cn("pointer-events-none absolute inset-0 flex items-center justify-center", className))
      .attr("role", "status"),
    {
      initial: false,
      animate: {
        y: exiting ? LOADING_LABEL_EXIT_Y_PX : 0,
        opacity: exiting ? 0 : 1,
        filter: exiting ? "blur(0.125rem)" : "blur(0rem)"
      },
      transition: { duration: LOADING_LABEL_EXIT_S, ease: [...LINE_LOADING_PULSE_EASE] }
    }
  ).children(
    ShimmeringText(h, {
      className:
        "whitespace-nowrap font-medium text-sm tracking-normal [--color:var(--muted-foreground)] [--shimmering-color:var(--foreground)]",
      text
    })
  )
}
