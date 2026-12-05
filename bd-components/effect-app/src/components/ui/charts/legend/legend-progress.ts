import { cn } from "@/lib/utils"
import type { AnyH } from "../chart-context"
import type { LegendItemContextValue } from "./legend-context"

// -----------------------------------------------------------------------------
// base-ui `Progress`, as its DOM (@base-ui/react 1.x): root `<div role=progressbar>`
// with a visually hidden `<span role=presentation>x</span>` after its children,
// `data-progressing` / `data-complete` on root, label, track and indicator, and the
// indicator's `inset-inline-start:0; height:inherit; width:N%` style.
// -----------------------------------------------------------------------------

const percentFmt = new Intl.NumberFormat(undefined, { style: "percent" })

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export interface ProgressState {
  /** `data-progressing` or `data-complete` (indeterminate when `value` is not finite; not used by the legend). */
  readonly status: "progressing" | "complete"
  /** Clamped percentage of the range. */
  readonly percentage: number
  readonly value: number
  readonly max: number
}

export function progressState(value: number, max: number, min = 0): ProgressState {
  const raw = ((value - min) * 100) / (max - min)
  const clampedValue = clamp(value, min, max)
  return {
    status: clampedValue === max ? "complete" : "progressing",
    percentage: clamp(Number.isNaN(raw) ? 0 : raw, 0, 100),
    value: clampedValue,
    max
  }
}

/** `Progress.Root`'s attributes; `labelId` becomes `aria-labelledby`. */
export function progressRootAttrs(state: ProgressState, labelId?: string | undefined): Record<string, string> {
  return {
    ...(labelId === undefined ? {} : { "aria-labelledby": labelId }),
    "aria-valuemax": String(state.max),
    "aria-valuemin": "0",
    "aria-valuenow": String(state.value),
    "aria-valuetext": percentFmt.format(state.percentage / 100),
    [`data-${state.status}`]: "",
    role: "progressbar"
  }
}

/** The state attribute `Progress.Track`, `.Indicator` and `.Label` carry. */
export const progressPartAttrs = (state: ProgressState): Record<string, string> => ({ [`data-${state.status}`]: "" })

/** The `<span role="presentation">x</span>` base-ui puts after the root's children. */
export const progressHiddenSpan = (h: AnyH) =>
  h.span
    .attrs({ role: "presentation" })
    .style({
      clipPath: "inset(50%)",
      overflow: "hidden",
      whiteSpace: "nowrap",
      border: "0",
      padding: "0",
      width: "1px",
      height: "1px",
      margin: "0",
      position: "fixed",
      top: "0",
      left: "0"
    })
    .children("x")

/** `Progress.Indicator`'s style (its own, then the caller's colour). */
export const progressIndicatorStyle = (state: ProgressState, color: string): Record<string, string> => ({
  insetInlineStart: "0",
  height: "inherit",
  width: `${state.percentage}%`,
  backgroundColor: color
})

export interface LegendProgressOptions {
  /** Track class name */
  trackClassName?: string
  /** Indicator class name */
  indicatorClassName?: string
  /** Track height. Default: "h-1.5" */
  height?: string
}

/** base-ui `Progress` root > track > indicator. */
export function LegendProgress(h: AnyH, ctx: LegendItemContextValue, options: LegendProgressOptions = {}) {
  const { trackClassName = "", indicatorClassName = "", height = "h-1.5" } = options
  const { item } = ctx
  if (!item.maxValue) return null
  const state = progressState(item.value, item.maxValue)
  return h.div
    .attrs(progressRootAttrs(state))
    .children(
      h.div
        .attrs({ ...progressPartAttrs(state), class: cn("w-full overflow-hidden rounded-full bg-muted", height, trackClassName) })
        .children(
          h.div
            .attrs({ ...progressPartAttrs(state), class: cn("h-full rounded-full transition-all duration-500", indicatorClassName) })
            .style(progressIndicatorStyle(state, item.color))
        ),
      progressHiddenSpan(h)
    )
}
